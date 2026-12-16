import {reader} from '../workshop-tools.mjs';
const read=reader(import.meta.url);
const lib=read('../docking/' + 'geometry.js');
const common=lib.slice(lib.indexOf("'use strict'"),lib.indexOf('  const ice=id')).replace('function hardware({id,mode,hatch}){','function hardware({school,kind,stock}){')+
 lib.slice(lib.indexOf('  const axis=(g,a)'),lib.indexOf('  function tag('));
let shader=read('../docking/' + 'render.js')
 .replace('const view=chain(rx(cam.pitch),ry(cam.yaw));','const view=chain(rz(cam.roll||0),rx(cam.pitch),ry(cam.yaw));')
 .replace('const span=Math.max((x1-x0)*h/w/.87,(y1-y0)/.86,cam.pair?1.96:1.6)*.5/cam.zoom;', 'const span=cam.span/cam.zoom;')
 .replace('const crop=[(x1+x0)*.5+cam.dx*span,(y1+y0)*.5+span*cam.dy,h/w/span,1/span];', 'const pivot=point(view,cam.focus);const crop=[pivot[0]+cam.dx*span,pivot[1]+span*cam.dy,h/w/span,1/span];')
 .replace('2400000','1980000')
 .replace('const local=typeof g.local===\'function\'?g.local(cam.t):g.local;', 'const local=typeof g.local==="function"?g.local(cam.t,cam.gap):g.local;')
 .replace('float gloss=m==1?.74:.115;', 'float gloss=m==1?.68:.115;')
 .replace('tex*vec2(4.,7.)','tex*vec2(8.,5.)')
 .replace('vec3(.31,.32,.38)','vec3(.21,.22,.27)')

 .replace("gl.uniform1i(loc(sky,'backdrop'),cam.sky?1:0);","gl.uniform1i(loc(sky,'backdrop'),cam.sky?2:1);")

 .replace('vec3 c=albedo*(vec3(.29,.34,.41)','vec3 c=albedo*(vec3(.265,.314,.414)')
 .replace("float y=r.y+.26*r.x;",`float y=r.y+.26*r.x;
        if(m==4)y+=.24*(P.y-.88)+.08*P.x;`)
 .replace('if(m==5)c=',`if(m==4){
          float line=P.y*.74+.24*P.x-.26*P.z+.06*P.x*P.y;
          float coast=noise(P.xy*11.+P.zz*13.)*.49+noise(P.xy*34.+P.zx*13.)*.32;
          env+=vec3(.13,.27,.49)*smoothstep(.31,.42,line)*(1.-smoothstep(.47,.63,line));
          env+=vec3(.65,.91,1.)*exp(-abs(line-.487)*65.)*.65+vec3(.35,.51,.61)*coast*exp(-abs(line-.442)*12.);
        }
        if(m==5)c=`)
 .replace('if(m==6)c=albedo*1.4+vec3(.13);','if(m==6)c=albedo*1.4+vec3(.13);if(m==7)c=albedo*(.82+.06*sin(P.y*360.))+vec3(.16,.1,.04);')
 .replace('const sun=unit([-.57,.8,.61])','const sun=unit([-.52,.74,.75])')
 .replace('void main(){\n      vec2 p=(uv-.5)*dim/dim.y;',read('sky.glsl')+'\n    void main(){\n      vec2 p=(uv-.5)*dim/dim.y;\n      if(backdrop==2){color=vec4(orbit(p),1.);return;}');
shader=shader.slice(0,shader.indexOf('      const [a,b,c,d]=chain(view,g.world)'))+`
      // Cache local bounds, then project their eight corners for each articulated pose.
      if(!g.bounds){
        const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
        for(let i=0;i<g.data.length;i+=12)for(let j=0;j<3;j++){
          lo[j]=Math.min(lo[j],g.data[i+j]);hi[j]=Math.max(hi[j],g.data[i+j]);
        }
        g.bounds=Array.from({length:8},(_,i)=>lo.map((x,k)=>i&(1<<k)?hi[k]:x));
      }
      const m=chain(view,g.world);
      for(const v of g.bounds){
        const [x,y]=point(m,v);
        x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      }
    }
    const [cx,cy]=point(view,cam.focus);
    cam.span=Math.max(cam.span,Math.max(cx-x0,x1-cx)*h/w*1.1,Math.max(cy-y0,y1-cy)*1.11);
    radius=cam.radius;
    `+shader.slice(shader.indexOf('const light=[0,1,2]'));
const models=common+read('models.js');
export {models,shader,common};
