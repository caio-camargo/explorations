import assert from 'node:assert/strict';
export function check({hardware,reference,chain}){
 const near=(a,b)=>assert(Math.abs(a-b)<.0005,a+' expected '+b);
 let variants=0,poses=0,clear=Infinity;
 const mins={};
 const ref=k=>reference.find(d=>d.key===k);
 for(let school=0;school<6;school++)for(let kind=0;kind<3;kind++){
  for(const stock of [false,true])for(const stack of kind===2?[false]:[true,false]){
   const {nodes,nodesByRole:parts}=hardware({school,kind,stock,stack,engine:true});
   const bounds={};
   for(const g of nodes){
     g.world=g.parent?chain(g.parent.world,typeof g.local==='function'?g.local(0):g.local):g.local;
     g.tag=g.role||g.parent?.tag;
     if(!g.data.length)continue;
     const m=g.world,b=bounds[g.tag]??={bottom:Infinity,top:-Infinity,inner:Infinity,outer:0};
     const d=g.data;assert(d.every(Number.isFinite));assert.equal(d.length%36,0);
     const P=j=>[0,1,2].map(k=>m[0][k]*d[j]+m[1][k]*d[j+1]+m[2][k]*d[j+2]+m[3][k]);
     for(let j=0;j<d.length;j+=12){
       const [x,y,z]=P(j);
       b.bottom=Math.min(b.bottom,y);b.top=Math.max(b.top,y);b.outer=Math.max(b.outer,Math.hypot(x,z));
       if(g.tag==='body'||g.tag==='cap'){
         const [u,,v]=P(j%36===24?j-24:j+12),dx=u-x,dz=v-z;
         const t=Math.min(1,Math.max(0,-(x*dx+z*dz)/(dx*dx+dz*dz||1)));
         b.inner=Math.min(b.inner,Math.hypot(x+t*dx,z+t*dz))
       }
     }
   }
   const y=stack?ref('adapt').h:0;
   if(kind!==2){
     near(bounds.engine.bottom,y+ref('istage').h);near(bounds.engine.top,y+ref('istage').h+ref('petrel').h);
     if(!stock){
       near(bounds.ring.bottom,y);near(bounds.cap.top,bounds.engine.top);
       for(const key of ['body','cap']){
         const delta=bounds[key].inner-bounds.engine.outer;
         clear=Math.min(clear,delta);
         mins[key]=Math.min(mins[key]??Infinity,delta);
       }
     }else near(bounds.interstage.top,bounds.engine.top)
   }
   if(stack||kind===2){
     near((stock?bounds.adapter:bounds.skirt).bottom,0);
     near((stock?bounds.adapter:bounds.throat).top,ref('adapt').h);
   }
   if(stack){
      near(bounds.upper.bottom,bounds.engine.top);near(bounds.lower.top,0);
   }
   for(let j=0;j<=10;j++){
     const t=j/10;
     for(const g of Object.values(parts))assert(g.local(t).flat().every(Number.isFinite));
     if(stack)near(parts.upper.local(t)[3][1]-parts.engine.local(t)[3][1],ref('petrel').h);
     poses++
   }
   variants++
  }
 }
 console.log({variants,poses,mins});
 assert(clear>0,'Engine envelope overlap');
}
