  const root=node(null), n=school, sides=[-1,1];
  const ink=rgb('222e3a'), cool=rgb('8999a7',1), lip=rgb('d9ddda',1), burn=rgb('a45b36',1);
  const paint=rgb(['ede9da','859e86','797d54','f0f4f2','bf6037','343d50'][n]);
  const edge=rgb(['353e48','31443e','454437','254868','53382c','161b25'][n]);
  const trim=rgb(['ff7037','ed5939','f6bb4b','48badf','ffc444','61ecd2'][n]);
  const metal=n===5?COPPER:AL;
  // Read the current game meshes into the preview's 12-float format.
  function stockPart(g,i){
    const v=new Int16Array(Uint8Array.from(atob(reference[i].data),c=>c.charCodeAt(0)).buffer);
    for(let j=0;j<v.length;j+=10){
      for(let k=0;k<9;k++)g.data.push(v[j+k]/4096);
      g.data.push(i?v[j+9]/4096:9,0,0)
    }
  }
  if(mounted)for(const s of sides){
    const a=node(root,t=>chain(at([s*(.75+t*.312),0,0]),ry(s<0?-TAU/28:0)));
    a.tank=s;stockPart(a,n+1)
  }
  const g=node(root);
  if(stock){stockPart(g,0);return {nodes,g}}
  // Coordinates in millimetres. Local X runs out from the core. The gap centre is the origin.
  const beam=(a,b,r,c,d=r,N=12)=>rod(g,a,b,r,c,N,true,d);
  const cub=(p,size,c,r=frame())=>box(g,p,size,c,r);
  const ztube=(x,y,z,v,r,c,b=r,N=16)=>beam([x,y,z],[x,y,v],r,c,b,N);
  const xtube=(x,v,y,z,r,c,b=r,N=16)=>beam([x,y,z],[v,y,z],r,c,b,N);
  const cylinder=(a,b,r,c)=>beam(a,b,r,c,r,16);
  const rail=(a,b,w,d,c)=>{
    const v=minus(b,a);
    cub(mix(a,b,.5),[Math.hypot(...v),w,d],c,rz(Math.atan2(v[1],v[0])))
  };
  function washer(x,y,z,r,s){
    ztube(x,y,z,z+s*3,r,ink,r,12);
    ztube(x,y,z+s*3,z+s*7,r*.84,lip,r*.68,6);
    ztube(x,y,z+s*7,z+s*7.6,r*.322,BLACK,r*.322,6)
  }
  function pivot(x,y,z,r,c=metal){
    const s=Math.sign(z);
    ztube(x,y,z-s*22,z+s*10,r,edge);
    ztube(x,y,z+s*10,z+s*14,r*.99,c,r*.854);
    ztube(x,y,z+s*14,z+s*18,r*.718,TI);
    washer(x,y,z+s*18,r*.52,s)
  }
  function link(a,b,w,d,c,col=metal){
    rail(a,b,w,d,c);
    const s=Math.sign(a[2]),offset=[0,0,s*(d*.5+1)];
    rail(plus(mix(a,b,.15),offset),plus(mix(a,b,.85),offset),w*.44,3,col);
  }
  function bevel(points,z0,z1,c,side=edge){
    const P=(i,z)=>[...points[i],z],sgn=Math.sign(z1-z0);
    for(let i=0;i<points.length;i++){
      const j=(i+1)%points.length;
      quad(g,P(i,z0),P(i,z1),P(j,z1),P(j,z0),side)
    }
    for(const z of [z0,z1])for(let i=1;i<points.length-1;i++){
      const A=P(0,z),B=P(i,z),D=P(i+1,z),N=[0,0,z===z0?-sgn:sgn];
      for(const p of [A,B,D])vertex(g,p,N,c)
    }
  }
  // Chord across the tank's 28-sided barrel. Match the drawn shell, including its inset from the skirt.
  function shellX(z){
    const a=TAU/28,i=Math.floor(Math.asin(Math.abs(z)/615)/a),u=i*a,v=u+a;
    return 750-615*cos(u)+(Math.abs(z)-615*sin(u))*(cos(u)-cos(v))/(sin(v)-sin(u))
  }
  function shoe(s,y0,y1,w,inset,depth,face,side,cut=14){
    const point=(z,top,d)=>[s*(shellX(z)-d),(top?y1:y0)+(top?-1:1)*Math.max(0,Math.abs(z)-w+cut),z];
    const edge=615*sin(TAU/28);
    const zs=[-w,-w+cut,-edge,0,edge,w-cut,w].filter(z=>Math.abs(z)<=w).sort((a,b)=>a-b);
    const P=(z,i)=>point(z,i===1||i===2,i>=2?inset+depth:inset);
    for(let j=1;j<zs.length;j++){
      const a=zs[j-1],b=zs[j];if(b-a<.001)continue;
      for(let i=0;i<4;i++){
        const k=(i+1)%4;
        quad(g,P(a,i),P(a,k),P(b,k),P(b,i),i===2?face:side)
      }
    }
    for(const z of [-w,w])quad(g,P(z,0),P(z,1),P(z,2),P(z,3),side)
  }
  function foot(s,y,h,w){
    shoe(s,y-h,y+h,w,-2,8,TI,TI);
    // Recessed contact pads and flush fasteners on the hidden face of each shoe.
    for(const k of [-1,1]){
      const yk=y+k*(h-34);
      shoe(s,yk-19,yk+19,w-14,-3.15,1.45,edge,edge,9);
      shoe(s,yk-6,yk+6,w-27,-3.7,1,TI,edge,4);
      for(const j of [-1,1]) {
        const z=j*(w-31),k=g.data.length;
        xtube(3,4.1,yk,z,9,cool,8.3,8);
        xtube(4.1,4.5,yk,z,4,BLACK,4,6);
        // Follow the same polygonal shell as the pad under each fastener.
        for(let i=k;i<g.data.length;i+=12){
          const a=s*j*(Math.floor(Math.asin(Math.abs(g.data[i+2])/615)*28/TAU)+.5)*TAU/28;
          const nx=s*g.data[i+3],nz=g.data[i+5];
          g.data[i]=s*(shellX(g.data[i+2])+g.data[i]);
          g.data[i+3]=nx*cos(a)+nz*sin(a);g.data[i+5]=nz*cos(a)-nx*sin(a)
        }
      }
    }
    if(h>100)for(const j of [-1,1]){
      const z=j*70,x=s*(shellX(z)+2);
      cub([x,0,z],[4,192,8],TI,ry(-s*j*.111));
    }
    shoe(s,y-h+4,y+h-4,w-5,6,15,paint,edge);
    for(const t of sides)for(const q of sides){
      const z=q*(w-24),H=y+t*(h-24),x=s*(shellX(z)-20);
      xtube(x,x-s*3,H,z,10,TI,10,10);xtube(x-s*3,x-s*9,H,z,7.6,metal,7,6);
      xtube(x-s*9,x-s*10,H,z,3,ink,3,6)
    }
    for(const q of sides){
      const z=q*w,x=s*(shellX(w)-10);
      cub([x,y,z],[14,Math.min(h*.93,70),4],trim);
      for(const t of sides)washer(x,y+t*(h-19),z,6,q)
    }
  }
  const W=[188,165,201,184,178,170][n],J=W-51;
  function socket(s,y,z,r=27){
    const x=s*(shellX(z)-16),q=Math.sign(z);
    cub([x-s*8,y,z],[24,2*r+14,2*r+9],edge);
    const shape=[[s*119,y-r-7],[s*85,y-r],[s*70,y-r*.45],[s*70,y+r*.45],[s*85,y+r],[s*119,y+r+7]];
    bevel(shape,z-q*24,z+q*18,paint,metal);
    pivot(s*89,y,z+q*12,r*.78)
  }
  function collar(a,b,r,c){
    const f=t=>mix(a,b,t);
    beam(a,b,r*.56,lip);beam(a,f(.62),r*.816,c);
    for(const [t,e,k,col] of [[0,.11,1,TI],[.111,.166,.934,trim],[.49,.544,.89,trim],[.55,.622,.965,edge],[.829,.95,.881,metal],[.95,1,1,TI]])beam(f(t),f(e),r*k,col)
  }
  function plumbing(z,y=0){
    const q=Math.sign(z);
    wire(g,[[-117,y+22,z],[-64,y+22,z],[-35,y+7,z+q*7],[39,y-8,z+q*7],[69,y-23,z],[116,y-23,z]],5,n===0?burn:ink,8);
    for(const s of sides){
      const h=y-s*23;
      if(n===0){cub([s*118,h+s*-8,z],[24,41,30],edge);cub([s*111,h,z],[25,28,32],TI)}
      xtube(s*89,s*101,h,z,11,metal,11,8);xtube(s*101,s*124,h,z,13,s<0?COPPER:TI,13,8)
    }
  }
  for(const s of sides){
    if(n===0||n===5){
      for(const t of sides)foot(s,t*116,83,W);
      shoe(s,-89,89,48,-1,15,edge,TI,7)
    }else{
      foot(s,0,199,W);
      if(n===2||n===4)shoe(s,-158,158,25,19,11,TI,edge,7)
    }
  }
  if(n===0){
    // Paired ivory yokes and a continuous pin across each pair of cheeks.
    for(const t of sides){
      const y=t*116;
      ztube(0,y,-J,J,27,TI);
      ztube(0,y,-J*.72,J*.72,31,paint);
      for(const q of sides){
        const z=q*J;ztube(0,y,z*.63,z*.785,32,trim);
        for(const s of sides){
          const a=[s*90,y,z],b=[s*9,y,z];
          link(a,b,50,34,s<0?paint:cool,edge);
          socket(s,y,z);
          rail([s*112,y+t*32,z],[s*64,y+t*28,z],10,36,paint)
        }
        ztube(0,y,z*.8,z+q*18,37,ink);
        ztube(0,y,z+q*18,z+q*25,36,trim,31);
        pivot(0,y,z+q*26,25,lip)
      }
    }
    for(const s of sides)for(const t of sides){
      const z=s*(t===s?74:50);
      rail([t*97,116,z],[-t*97,-116,z],19,18,t===s?edge:cool);
      cub([t*104,0,z],[22,216,24],edge)
    }
    plumbing(105);plumbing(-105);
    for(const q of sides){ztube(0,0,q*47,q*87,19,TI);washer(0,0,q*87,13,q)}
  }
  if(n===1){
    for(const q of sides){
      const z=q*J;
      for(const s of sides){
        const pos=z+s*q*17;
        link([-94,s*121,pos],[94,-s*121,pos],49,29,paint,edge);
        for(const t of sides)socket(t,-s*t*121,z,31)
      }
      pivot(0,0,z+q*28,43,trim);
      for(const t of sides)rail([t*104,-103,z],[t*104,103,z],23,30,edge)
    }
    ztube(0,0,-J,J,36,TI);
    for(const s of sides){
      collar([-117,s*102,0],[117,s*102,0],26,TI)
    }
  }
  if(n===2){
    // Two open trusses tied by a narrow central drum.
    for(const q of sides){
      const z=J*q;
      for(const t of sides){
        const a=[-94,t*130,z],b=[88,0,z],p=[95,t*130,z];
        rail(a,p,21,34,edge);link(a,b,29,28,metal,TI);
        socket(-1,a[1],z,25);
        socket(1,p[1],z,23);
        cub([0,130*t,z+q*18],[58,12,3],trim);
        rail([99,t*140,z],[99,0,z],33,40,paint);
      }
      socket(1,0,z,32);
      pivot(-24,0,z,20,trim);
      rail([-24,86,z],[-24,-86,z],19,21,paint)
    }
    collar([-116,0,0],[116,0,0],47,paint);
    for(const t of sides)wire(g,[[-123,t*142,0],[-95,t*144,0],[-44,t*99,0],[-44,t*42,0]],7,COPPER,8);
    for(const t of sides)ztube(-93,t*129,-J,J,14,metal);
  }
  if(n===3){
    // Hollow swept arches leave clear daylight through the web.
    for(const q of sides){
      const z=J*q;
      for(const t of sides){
        const points=[[119,158],[81,155],[22,115],[-29,108],[-112,131],[-112,70],[-56,51],[7,52],[71,81],[119,89]];
        const pts=points.map(([x,y])=>[x,t*y]);
        for(let i=0;i<4;i++){
          const a=pts[i],b=pts[i+1],c=pts[8-i],d=pts[9-i];
          const P=(p,u)=>[...p,z+u*q];
          quad(g,P(a,21),P(b,21),P(c,21),P(d,21),paint);
          quad(g,P(a,-21),P(b,-21),P(c,-21),P(d,-21),edge);
          quad(g,P(a,-21),P(b,-21),P(b,21),P(a,21),metal);
          quad(g,P(c,-21),P(d,-21),P(d,21),P(c,21),edge);
          const A=mix(a,d,.75),B=mix(b,c,.75);
          quad(g,P(A,22),P(B,22),P(mix(b,c,.92),22),P(mix(a,d,.92),22),trim)
        }
        for(const s of sides)pivot(91*s,t*(s===1?117:99),z+q*16,22,edge);
        cub([-108,t*95,z],[29,86,54],edge);
        cub([109,t*120,z],[24,80,54],edge)
      }
    }
    for(const t of sides){
      ztube(-10,t*81,-J,J,25,edge);
      ztube(-10,t*81,-86,86,29,lip)
    }
    plumbing(64);plumbing(-64)
  }
  if(n===4){
    for(const q of sides){
      const z=q*(J-2);
      for(const t of sides){
        const a=[105,t*131,z],b=[-89,0,z];
        collar(a,b,27,metal);socket(1,t*131,z,26);
        rail([-101,0,z],[-101,t*153,z],31,49,edge);
        rail([-101,t*144,z],[-43,t*102,z],23,28,paint);
        pivot(-101,144*t,z+q*18,18,trim);
      }
      socket(-1,0,z,34);pivot(-78,0,z+q*26,32,trim)
    }
    for(const s of sides){
      ztube(99,s*126,-J,J,22,paint);
      rail([-109,s*135,0],[94,s*29,0],31,42,edge)
    }
    ztube(-89,0,-J,J,31,metal);ztube(98,0,-J,J,19,TI);
    for(const q of sides)pivot(98,0,q*(J-6),21,metal);
    cub([98,0,0],[28,275,54],paint)
  }
  if(n===5){
    for(const q of sides){
      const z=q*J;
      for(const s of sides){
        link([s*90,126,z],[s*52,0,z],32,32,paint,COPPER);
        link([s*90,-126,z],[s*52,0,z],32,32,paint,COPPER);
        socket(s,126,z,23);socket(s,-126,z,23);
        pivot(s*52,0,z+q*11,21,trim);
        for(const t of sides){
          rail([s*88,t*123,z],[s*47,t*123,z],17,18,edge);
          beam([s*47,t*121,z],[s*47,t*121,z*.50],9,COPPER)
        }
      }
      collar([-86,0,z],[86,0,z],19,COPPER)
    }
    for(const t of sides){
      ztube(0,t*121,-66,66,26,edge);
      collar([-117,t*121,0],[117,t*121,0],28,paint);
      cub([0,t*121,t*60],[106,51,28],edge);
      cub([0,t*121,-t*60],[106,51,28],edge);
      for(const q of sides)cub([0,t*121,q*75],[79,7,3],trim)
    }
  }
  for(let i=0;i<g.data.length;i+=12)for(let j=0;j<3;j++)g.data[i+j]*=.001;
  return {nodes,g};
}
