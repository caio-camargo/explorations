// Review the docking motion using opposed depth maps along the coupling axis.
// This samples exported art, not load capacity or tolerances.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('docking.html',import.meta.url),'utf8');
const src=readFileSync(new URL('geometry.js',import.meta.url),'utf8').trim();
assert(html.includes(src));
const {hardware,chain,point}=new Function(src+'\nreturn {hardware,chain,point}')();
const N=360,S=N/3.4;
for(let id=0;id<3;id++){
  const {nodes}=hardware({id,mode:2,hatch:false});
  for(const g of nodes)assert(g.data.every(Number.isFinite)&&g.data.length%36===0);
  for(const t of [0,.3,.51,.66,.83,.9,.95,1]){
    const buffers=[0,1].map(()=>new Float32Array(N*N).fill(-5));
    const owners=[0,1].map(()=>new Uint16Array(N*N));
    let half=-1;
    const hookBack=new Float32Array(N*N).fill(5),lipBack=new Float32Array(N*N).fill(5);
    for(let j=0;j<nodes.length;j++){
      const g=nodes[j],L=typeof g.local==='function'?g.local(t):g.local;
      if(!g.parent)half++;
      g.world=g.parent?chain(g.parent.world,L):L;
      const v=g.data,B=buffers[half],who=owners[half],m=g.world;
      const pos=i=>{
        const [x,y,z]=point(m,[v[i],v[i+1],v[i+2]]);
        return [y*S+N/2,z*S+N/2,half?-x:x];
      };
      for(let i=0;i<v.length;i+=36){
        const a=pos(i),b=pos(i+12),c=pos(i+24);
        if(Math.max(a[2],b[2],c[2])<-.34)continue;
        const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;
        if(Math.abs(det)<1e-8)continue;
        const x0=Math.ceil(Math.min(a[0],b[0],c[0])),x1=Math.max(a[0],b[0],c[0]);
        const y0=Math.ceil(Math.min(a[1],b[1],c[1])),y1=Math.max(a[1],b[1],c[1]);
        for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
          const u=((x-a[0])*ey-(y-a[1])*ex)/det,w=((y-a[1])*dx-(x-a[0])*dy)/det;
          if(u<0||w<0||u+w>1)continue;
          const z=a[2]+u*(b[2]-a[2])+w*(c[2]-a[2]),p=y*N+x;
          if(id===2) {
            if(half===1)lipBack[p]=Math.min(lipBack[p],z);
            if(half===0&&g.owner===4)hookBack[p]=Math.min(hookBack[p],z);
          }
          if(z>B[p]){B[p]=z;who[p]=j}
        }
      }
    }
    const contacts=new Map();
    let peak=-100;
    for(let p=0;p<N*N;p++){
      const d=buffers[0][p]+buffers[1][p];peak=Math.max(peak,d);
      if(d<.0001)continue;
      // A hook sweeps around and behind its lip. Opposed rays then see both.
      // The near surface of the hook must stay beyond the far side of the lip.
      if(id===2&&nodes[owners[0][p]].owner===4&&hookBack[p]+lipBack[p]>=-.0001)continue;
      const key=owners.map(map=>nodes[map[p]].owner).join('/');
      const prev=contacts.get(key);
      if(!prev||prev[0]<d)contacts.set(key,[d,(p%N-N/2)/S,(Math.floor(p/N)-N/2)/S].map(n=>+n.toFixed(4)));
    }
    if(contacts.size){console.log(id,t,Object.fromEntries(contacts));process.exitCode=1;}
    if(t===1)console.log('Checked', ['Iris','Needle','Quay'][id],nodes.length,'nodes');
  }
}
