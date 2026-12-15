import assert from 'node:assert/strict';

export function check({hardware,reference,point,chain,dot,cross}){
  const counts=new Set(),sides=new Set();
  let poses=0,peak=0;
  for(let school=0;school<6;school++)for(const kind of [1,2,3,0]){
    const {nodes,travel}=hardware({school,kind});
    let triangles=0;
    for(const g of nodes){
      assert.equal(g.data.length%36,0);
      assert(g.data.every(Number.isFinite));
      triangles+=g.data.length/36;
      for(let i=0;i<g.data.length;i+=12){
        const l=Math.hypot(g.data[i+3],g.data[i+4],g.data[i+5]);
        assert(Math.abs(l-1)<1e-5,'surface normal '+[kind,school,i,l]);
      }
    }
    assert(triangles>3000);peak=Math.max(peak,triangles);
    const tag=k=>nodes.filter(g=>g.tag===k);
    assert.equal(tag('sole').length,kind===0||kind===1?[4,3,4,4,5,6][school]:0);
    assert.equal(tag('array').length,kind===0||kind===2?2:0);
    assert.equal(tag('wheel').length,kind===0||kind===3?(school===0||school===3?4:6):0);
    assert.equal(tag('person').length,1);
    if(kind===0)counts.add(triangles);
    for(let step=0;step<=12;step++){
      const t=step/12;
      for(const g of nodes){
        const m=typeof g.local==='function'?g.local(t):g.local;
        assert(m.flat().every(Number.isFinite));
        assert(Math.abs(dot(m[0],cross(m[1],m[2]))-1)<1e-6);
        g.world=g.parent?chain(g.parent.world,m):m;
        if(g.tag==='wheel'){
          const b=point(g.world,[0,0,0]);
          assert(Math.abs(b[1]-reference.wheel)<1e-7);
          const v=point(g.world,[0,reference.wheel,0]);
          const angle=(t-1)*travel/reference.wheel;
          assert(Math.abs(v[1]-b[1]-reference.wheel*Math.cos(angle))<1e-7);
          assert(Math.abs(g.local(t)[1][2]-Math.sin(angle))<1e-7);
        }
        if(g.tag==='person'&&step===0){
          let y=Infinity;
          for(let j=0;j<g.data.length;j+=12)y=Math.min(y,g.data[j+1]);
          assert(Math.abs(y)<1e-6);
        }
        if(g.tag==='sole')assert(Math.abs(g.world[3][1])<1e-8);
        if(g.tag==='array'){
          let low=Infinity;
          for(const v of nodes)if(v.parent===g)for(let j=0;j<v.data.length;j+=12)
            low=Math.min(low,point(chain(g.world,v.local),v.data.slice(j,j+3))[1]);
          assert(low>1);
          if(step===12)sides.add(Math.sign(m[0][1]));
        }
        if(g.tag==='deck'){
          const d=m[3][2];
          assert(Math.abs(d-(t-1)*travel)<1e-6);
        }
      }
      poses++;
    }
  }
  assert.equal(counts.size,6);
  assert.equal(sides.size,2);
  const bare=hardware({school:0,kind:3,person:false,surface:false});
  assert(!bare.nodes.some(g=>g.tag==='person'));
  console.log('Selene · 18 vehicles and shelters, 6 complete camps, '+poses+' poses. Largest scene '+peak+' triangles.');

  // The model centres are independent of the camera. Check the three unloading paths
  // on every wheel layout, including the transition from the incline to level ground.
  assert.deepEqual(reference.seconds.slice(0,2),[10,8]);
  const near=(a,b)=>assert(Math.abs(a-b)<1e-5,'expected '+b+', got '+a);
  let samples=0;
  for(let school=0;school<6;school++)for(const [kind,unloader] of [[4,0],[5,0],[5,1],[5,2],[6,0],[7,0],[8,0]]){
    const {nodes}=hardware({school,kind,unloader});
    const tags=key=>nodes.filter(g=>g.tag===key);
    const wheels=tags('wheel'),tips=tags('rampTip'),sleeves=tags('passage');
    const deck=tags('deck')[0];
    assert.equal(tags('person').length,kind===4?2:1);
    assert.equal(tags('panel').length,kind===4||kind===6?(school===1||school===4?8:2):0);
    assert.equal(sleeves.length,kind===4||kind===7?8:0);
    for(const g of nodes){
      assert.equal(g.data.length%36,0);
      assert(g.data.every(Number.isFinite));
    }
    const steps=kind===5?40:10;
    let lastReach=0;
    for(let j=0;j<=steps;j++){
      const t=j/steps;
      for(const g of nodes){
        const m=typeof g.local==='function'?g.local(t):g.local;
        assert(m.flat().every(Number.isFinite));
        const det=dot(m[0],cross(m[1],m[2]));
        if(g.tag==='cable')assert(det>.01);else near(det,1);
        g.world=g.parent?chain(g.parent.world,m):m;
      }
      samples++;
      if(sleeves.length){
        const reach=sleeves.at(-1).local(t)[3][1]+.547;
        assert(reach>=lastReach-1e-7);
        if(j===steps)assert(reach>=3.061&&reach<3.19);
        lastReach=reach;
      }
      if(kind!==5)continue;
      assert.equal(wheels.length,school===0||school===3?4:6);
      const R=reference.wheel,H=reference.drop;
      const start=deck.parent.world[3][2];
      const forward=deck.world[3][2]-start;
      for(const w of wheels){
        const [,y,z]=w.world[3];
        assert(y>=R-1e-6);
        if(j===steps)near(y,R);
        if(unloader===0){
          const a=Math.asin(H/reference.ramp),x=z-start-1.6;
          const expected=x<=0?H+R:x<R*Math.sin(a)?H+Math.sqrt(R*R-x*x):
            Math.max(R,H-x*Math.tan(a)+R/Math.cos(a));
          near(y,expected);
        }
        if(unloader===2&&t<=.877)near(w.local(t)[1][2],0);
      }
      if(unloader===0){
        assert.equal(tips.length,2);
        if(t>=.414)for(const g of tips)near(point(g.world,[0,0,2])[1],0);
        if(t<.43)near(forward,0);
        if(j===steps)assert(forward>9);
      }
      if(unloader===1){
        if(!j)near(deck.world[2][1],1);
        if(t>=.58)near(deck.world[2][1],0);
        if(j===steps)assert(forward>5);
      }
      if(unloader===2){
        if(t>.22&&t<.55)assert(deck.world[3][1]>H+.35);
        if(t>.78)near(deck.world[3][1],0);
        if(j===steps)assert(forward>7);
      }
    }
  }
  console.log('Surface operations · 42 configurations, '+samples+' poses. Ramp contacts, rack, gantry and link passed.');
}
