// CPU geometry check for the standalone parts study. Run only on this directory's own export.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
if(!process.argv[2])throw Error('Supply the exported parts HTML');
const html=readFileSync(process.argv[2],'utf8');
const families=html.includes('data-study="families"');
assert.ok(families||html.includes('data-study="parts"'));
const glStub=new Proxy({getProgramParameter:()=>true,getActiveUniform:()=>({name:"stub"}),getShaderParameter:()=>true},{
  get:(target,k)=>target[k]??(()=>({}))
});
const document={getElementById:()=>({getContext:()=>glStub})};
const ctx=vm.createContext({families,console,document,structuredClone,assert});
for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){
  if(code.includes('const studio=document.documentElement'))break;
  vm.runInContext(code,ctx);
}
vm.runInContext(`
const getSchool=partSchool,getHue=partHue,originalBody=partBody,originalDetail=greebles,defs=JSON.stringify(PARTS);
makeMesh=a=>{
  assert.ok(a.length>0 && a.length%(VX*3)===0 && a.every(Number.isFinite));
  return {n:a.length/VX};
};
const assemblies={Orbiter:PRESETS.Orbiter,base:['t1','fins','kestrel'],return:['chute','pod','shield'],deployed:['chute','pod','shield']};
if(families)FAMILIES.forEach((f,i)=>assert.equal(SCHOOL_IDS[f.key],i));
const keys=[...(families?['crew','t2']:[]),...craftEngines,'fins','shield','chute','dec',...Object.keys(assemblies)];
for(const name of keys){
  const parts=assemble(assemblies[name]||[name]).parts.filter(p=>p.on);
  const open=name==='deployed';
  const ref=kitMesh(parts,0,open);
  const counts=[ref.n/3];
  for(const style of (families?[0,1,2,3,4,5]:[1,2])){
    const mesh=families?familyMesh(parts,style,style,open):kitMesh(parts,style,open);
    assert.equal(partSchool,getSchool);
    assert.equal(partHue,getHue);
    if(families&&name==='fins')assert.deepEqual(mesh.bb,ref.bb);
    assert.equal(partBody,originalBody);
    assert.equal(greebles,originalDetail);
    assert.equal(PK,PK0);
    assert.equal(JSON.stringify(PARTS),defs);
    assert.ok(Math.abs(mesh.bb[1]-ref.bb[1])<1e-5,name);
    if(open)assert.ok(mesh.bb[4]>5);
    else assert.ok(Math.abs(mesh.bb[4]-ref.bb[4])<1e-5,name);
    counts.push(mesh.n/3);
  }
  if(families&&name==='Orbiter'){
    const high=upperOf(parts),calls=[];
    const draw=drawTank;
    try{
      drawTank=(...a)=>{calls.push([PK.i,PK.sch]);return draw(...a)};
      familyMesh(parts,1,3);
    }finally{drawTank=draw}
    assert.equal(calls.length,3);
    for(const [i,school] of calls)assert.equal(school,high.has(parts.find(p=>p.i===i))?3:1);
  }
  console.log(name,counts.join(' / '));
}
`,ctx);
