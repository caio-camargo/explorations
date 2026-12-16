// Orthographic turntable, with a light-space depth pass and procedural finishes.
'use strict';
function makeStudio(canvas){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true});
  if(!gl)throw Error('This study needs WebGL 2. Please enable graphics acceleration and reopen it.');
  function program(vert,frag){
    const p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+source);
      gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    return p;
  }
  const noise=`
    float hash(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float noise(vec2 p){
      vec2 a=floor(p),b=fract(p);
      b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
    }
  `;
  const sky=program(`
    out vec2 uv;
    void main(){
      uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(uv*2.-1.,.9999,1.);
    }`,`
    in vec2 uv;
    out vec4 color;
    uniform vec2 dim;
    uniform int backdrop;uniform vec4 foot;
    ${noise}
    void main(){
      vec2 p=(uv-.5)*dim/dim.y;
      vec3 c=mix(vec3(.04,.06,.088),vec3(.178,.226,.277),exp(-dot(p,p)*3.));
      if(backdrop==1){
        vec2 q=abs(fract(p*14.+.5)-.5)*dim.y/14.;
        c+=vec3(.013,.02,.025)*(1.-smoothstep(0.,1.1,min(q.x,q.y)));
        c+=.026*(1.-smoothstep(.6,1.8,max(q.x,q.y)));
      }
      vec2 shadow=(p-foot.xy)*foot.zw;
      c*=1.-.71*exp(-dot(shadow,shadow));
      color=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1.);
    }`);
  const vertex=`
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec4 surface;
    layout(location=3) in vec2 uv;
    uniform mat4 model;
    uniform mat3 view,light;
    uniform vec4 crop;
    uniform int pass;
    out vec3 N,S,P,W;
    out vec4 mat;
    out vec2 tex;
    void main(){
      P=pos;W=(model*vec4(pos,1.)).xyz;
      N=view*mat3(model)*normal;
      mat=surface;
      tex=uv;
      vec3 q=view*(model*vec4(pos,1.)).xyz;
      S=light*q;
      gl_Position=vec4(pass==1?S:vec3((q.xy-crop.xy)*crop.zw,-q.z/32.),1.);
    }`;
  const depth=program(vertex,`
    uniform float id;
    in vec3 W;uniform int cut;
    out vec4 c;
    void main(){if(W.z>0.&&(cut==2||(cut==1&&W.x>0.)))discard;c=vec4(id,0.,0.,1.);}`);
  const shader=program(vertex,`
    in vec3 N,S,P,W;
    uniform int cut;
    in vec4 mat;
    in vec2 tex;
    uniform highp sampler2D shadow;
    uniform vec3 sun;
    uniform float highlight;
    out vec4 color;
    ${noise}
    uniform mat3 light;
    float visibility(vec3 normal){
      vec3 q=S*.5+.5;
      vec3 n=normalize(light*normal);
      vec2 slope=-n.xy*sign(n.z)/max(abs(n.z),.06);
      float z=q.z-.00023-.000075/max(abs(n.z),.04),v=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 uv=(floor(q.xy*1536.)+vec2(i,j)+.5)/1536.;
        v+=step(z+dot(uv-q.xy,slope),texture(shadow,uv).r);
      }
      return .29+.71*v/9.;
    }
    float grid(vec2 p,float w){
      vec2 d=abs(fract(p+.5)-.5),a=max(fwidth(p),vec2(.0001));
      vec2 v=(1.-smoothstep(vec2(w)-a*.5,vec2(w)+a*.5,d))*min(vec2(1.),w*2./a);
      return max(v.x,v.y);
    }
    void main(){
      if(W.z>0.&&(cut==2||(cut==1&&W.x>0.)))discard;
      vec3 n=normalize(N);
      if(n.z<0.)n=-n;
      vec3 albedo=mat.rgb;
      int m=int(mat.a+.5);
      float gloss=m==1?.74:.115;
      if(m==2){
        vec2 a=vec2(P.x+P.z*.71,P.y-P.z*.84)*42.;
        float b=noise(a*.41)*.52+noise(a)*.32+noise(a*2.7)*.16;
        vec2 slope=vec2(dFdx(b),dFdy(b))/max(.08,length(fwidth(a))*.36);
        n=normalize(n+vec3(clamp(slope,vec2(-.58),vec2(.58)),0.));
        albedo*=.66+.64*b;
        gloss=.9;
        albedo+=mat.rgb*.15;
      }
      if(m==3){
        vec2 st=tex*vec2(4.,7.);
        albedo+=vec3(.009,.019,.044)*hash(floor(st));
        albedo+=grid(st,.028)*vec3(.31,.32,.38)+grid(st*vec2(1.,4.),.012)*vec3(.08,.1,.1);
        gloss=.19;
      }
      float nl=max(0.,dot(n,sun)),vis=visibility(N);
      vec3 r=reflect(vec3(0.,0.,-1.),n);
      float spec=max(0.,dot(r,sun));
      float fres=pow(1.-max(n.z,0.),3.);
      float rim=max(0.,dot(n,normalize(vec3(1.,-.3,-.57))));
      vec3 c=albedo*(vec3(.29,.34,.41)+.13*max(-n.y,0.)+vec3(.86,.786,.69)*nl*vis);
      c+=gloss*vis*(pow(spec,38.)*.79+pow(spec,7.)*.32)*mix(vec3(1.),albedo,m==2?.72:.15);
      c+=vec3(.4,.63,.87)*(fres*.24+rim*rim*.72)*(.52+gloss*.67);
      if(m==4||m==5){
        float y=r.y+.26*r.x;
        float land=step(y,-.14);
        vec2 ground=r.xz / max(.3,-r.y);
        float cloud=noise(ground*4.)*.68+noise(ground*14.)*.32;
        vec3 env=mix(vec3(.034,.068,.122)+.16*max(0.,y),vec3(.055,.17,.36)+.42*smoothstep(.26,.88,cloud),land);
        if(m==4)env*=.57;
        env+=vec3(.36,.69,1.)*exp(-abs(y+.14)*14.);
        env+=vec3(.62,.79,1.)*smoothstep(.37,.63,y)*(1.-smoothstep(.64,.7,y))*smoothstep(-.15,.34,r.x);
        env+=vec3(1.,.96,.86)*pow(spec,32.)*1.75;
        env+=pow(max(0.,dot(r,normalize(vec3(.9,.16,.42)))),24.)*.57;
        if(m==5)c=env*.78+c*.36+fres*.29;
        else c=vec3(.021,.058,.138)+env*vec3(.45,.7,.99)+vec3(.048,.28,.44)*pow(n.z,17.)+fres*.48;
      }
      if(m==1){
        float l=r.x*.37+r.y;
        c+=albedo*(.23*smoothstep(.25,.52,l)*(1.-smoothstep(.55,.63,l))+.16*exp(-abs(l+.48)*18.));
        c+=.022*(hash(floor(P.xy*812.)+floor(P.z*613.))-.5);
      }
      if(m==11){
        c=albedo*(vec3(.56,.508,.49)+vec3(.61,.604,.566)*nl*(.33+.67*vis)+.044*n.z);
        c+=.075*pow(spec,21.)*vis;
      }
      if(m==7){
        c*=.966+.066*hash(gl_FragCoord.xy)+.027*sin((P.x+P.y)*1478.)*sin(P.z*1337.);
      }
      if(m==8){
        float grain=noise(vec2(P.x-P.z*.8,P.y+P.z*.3)*177.);
        c*=.765+.224*grain;
        c+=vec3(.68,.81,1.)*(.18*pow(1.-abs(r.y+.12*r.x),7.)+.25*pow(spec,12.)+.21*fres);
        c+=vec3(.1,.084,.071)*max(0.,-r.y);
      }
      if(m==9||m==10){
        float y=r.y+.17*r.x+.16*r.x*r.x+.129;
        float sea=1.-smoothstep(-.022,.015,y);
        vec2 p=r.xz/max(.26,-r.y);
        float b=noise(p*3.)*.63+noise(p*8.)*.25+noise(p*28.)*.12;
        float clouds=smoothstep(.4,.79,b);
        float glow=exp(-abs(y)*12.);
        float sky=.06+.32*max(0.,y);
        float value=mix(sky,.23+.29*clouds+.13*r.z,sea)+glow*.37;
        if(m==9)c=vec3(.128,.052,.018)+vec3(1.53,.886,.243)*value+vec3(.32,.26,.13)*glow;
        else c=vec3(.017,.036,.075)+vec3(.25,.54,.83)*value+vec3(.18,.38,.47)*glow;
        float strip=smoothstep(.39,.46,y)*(1.-smoothstep(.56,.62,y))*smoothstep(.16,.21,r.x)*(1.-smoothstep(.74,.785,r.x));
        c+=vec3(.98,.94,.82)*(.39*strip+pow(spec,56.)*1.62+pow(spec,15.)*.27);
        c+=vec3(.5,.72,1.)*fres*.35;
        c*=.68+.32*vis;
      }
      if(m==6)c=albedo*1.4+vec3(.13);
      c=mix(c,c*vec3(1.22,1.,.7)+vec3(.18,.092,0.),highlight*.72);
      c=min(c,.84)+.16*(1.-exp(-max(c-.84,vec3(0.))*6.25));
      color=vec4(c,1.);
    }`);

  const fb=gl.createFramebuffer(),map=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,1536,1536);
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,filter,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Depth buffer unavailable');
  const sun=unit([-.57,.8,.61]),right=unit(cross(Y,sun)),up=cross(sun,right);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  [3,3,4,2].forEach((n,i)=>{
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,48,[0,12,24,40][i]);
  });
  let nodes=[],radius=5,pose=0;
  function upload(design){
    pose=design.pose;nodes=suitModel(design).nodes;
    let size=0;
    for(const g of nodes){g.offset=size/12;g.count=g.data.length/12;size+=g.data.length}
    const data=new Float32Array(size);
    for(const g of nodes){
      data.set(g.data,g.offset*12);
      g.data=data.subarray(g.offset*12,(g.offset+g.count)*12);
    }
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  }
  const locations=new Map();
  function loc(p,k){
    if(!locations.has(p))locations.set(p,{});
    const table=locations.get(p);
    if(!(k in table))table[k]=gl.getUniformLocation(p,k);
    return table[k];
  }
  function draw(cam,pick){
    const dpr=clamp(Math.sqrt(2400000/(canvas.clientWidth*canvas.clientHeight)),1,2),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
    if(w*h===0)return;
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
    const view=chain(rx(cam.pitch),ry(cam.yaw));
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,extent=0;
    for(const g of nodes){
      const local=typeof g.local==='function'?g.local(cam.t):g.local;
      g.world=g.parent?chain(g.parent.world,local):local;
      if(!g.count)continue;
      const [a,b,c,d]=chain(view,g.world),v=g.data;
      for(let i=0;i<v.length;i+=36){
        const u=v[i],j=v[i+1],k=v[i+2];
        const x=a[0]*u+b[0]*j+c[0]*k+d[0],y=a[1]*u+b[1]*j+c[1]*k+d[1],z=a[2]*u+b[2]*j+c[2]*k+d[2];
        if(!cam.focus||g.owner===cam.focus){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
        extent=Math.max(extent,x*x+y*y+z*z);
      }
    }
    radius=Math.sqrt(extent)*1.04;
    const light=[0,1,2].flatMap(i=>[right[i]/radius,up[i]/radius,-sun[i]/radius]);
    const span=Math.max((x1-x0)*h/w/.87,(y1-y0)/.86,cam.focus?.58:cam.sheet?2.25:1.6)*.5/cam.zoom;
    const crop=[(x1+x0)*.5+cam.dx*span,(cam.sheet?.026:(y1+y0)*.5)+span*cam.dy,h/w/span,1/span];
    function pass(p,mode){
      gl.useProgram(p);
      gl.uniform1i(loc(p,'pass'),mode);
      gl.uniform1i(loc(p,'cut'),cam.cut?(cam.pair?2:1):0);
      gl.uniform3fv(loc(p,'sun'),sun);
      gl.uniform4fv(loc(p,'crop'),crop);
      gl.uniformMatrix3fv(loc(p,'view'),false,view.slice(0,3).flat());
      gl.uniformMatrix3fv(loc(p,'light'),false,light);
      for(const g of nodes)if(g.count){
        gl.uniformMatrix4fv(loc(p,'model'),false,g.world.flatMap((v,i)=>[...v,i===3?1:0]));
        if(mode===2)gl.uniform1f(loc(p,'id'),(g.owner+1)/255);
        if(mode===0)gl.uniform1f(loc(p,'highlight'),g.owner===cam.lit?1:0);
        gl.drawArrays(gl.TRIANGLES,g.offset,g.count);
      }
    }
    gl.enable(gl.DEPTH_TEST);
    if(pick){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      pass(depth,2);
      const rgba=new Uint8Array(4);
      gl.readPixels(Math.floor(pick.x*dpr),h-1-Math.floor(pick.y*dpr),1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
      pick.id=rgba[0]-1;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.viewport(0,0,1536,1536);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    pass(depth,1);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,w,h);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(sky);
    gl.uniform2f(loc(sky,'dim'),w,h);
    const boots=vector(view,[0,-.919,.042]);
    const ground=pose<=1&&!cam.focus&&cam.pitch>=-.08&&cam.pitch<.75;
    gl.uniform4f(loc(sky,'foot'),ground?(boots[0]-crop[0])/(span*2):20,(boots[1]-crop[1])/(span*2),span*6.7,span*2/(.027+Math.max(0,cam.pitch)*.22));
    gl.uniform1i(loc(sky,'backdrop'),cam.sky?1:0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
    pass(shader,0);
  }
  return {draw,upload,gl};
}
