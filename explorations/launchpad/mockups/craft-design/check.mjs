// CPU geometry check for the standalone parts study. Run only on this directory's own export.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
if(!process.argv[2])throw Error('Supply the exported parts HTML');
const html=readFileSync(process.argv[2],'utf8');
assert.ok(html.includes('data-study="parts"'));
const glStub=new Proxy({getProgramParameter:()=>true,getActiveUniform:()=>({name:"stub"}),getShaderParameter:()=>true},{
  get:(target,k)=>target[k]??(()=>({}))
});
const document={getElementById:()=>({getContext:()=>glStub})};
const ctx=vm.createContext({console,document,structuredClone,assert});
for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){
  if(code.includes('const studio=document.documentElement'))break;
  vm.runInContext(code,ctx);
}
vm.runInContext(`
const originalBody=partBody,originalDetail=greebles,defs=JSON.stringify(PARTS);
makeMesh=a=>{
  assert.ok(a.length>0 && a.length%(VX*3)===0 && a.every(Number.isFinite));
  return {n:a.length/VX};
};
const assemblies={Orbiter:PRESETS.Orbiter,base:['t1','fins','kestrel'],return:['chute','pod','shield'],deployed:['chute','pod','shield']};
const keys=[...craftEngines,'fins','shield','chute','dec',...Object.keys(assemblies)];
for(const name of keys){
  const parts=assemble(assemblies[name]||[name]).parts.filter(p=>p.on);
  const open=name==='deployed';
  const ref=kitMesh(parts,0,open);
  const counts=[ref.n/3];
  for(const style of [1,2]){
    const mesh=kitMesh(parts,style,open);
    assert.equal(partBody,originalBody);
    assert.equal(greebles,originalDetail);
    assert.equal(PK,PK0);
    assert.equal(JSON.stringify(PARTS),defs);
    assert.ok(Math.abs(mesh.bb[1]-ref.bb[1])<1e-5,name);
    if(open)assert.ok(mesh.bb[4]>5);
    else assert.ok(Math.abs(mesh.bb[4]-ref.bb[4])<1e-5,name);
    counts.push(mesh.n/3);
  }
  console.log(name,counts.join(' / '));
}
`,ctx);
