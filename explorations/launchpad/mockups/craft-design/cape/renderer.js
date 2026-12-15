// Cape · perspective studio with a cached sun shadow pass
'use strict';
function capeStudio(canvas){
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

  const nodes=buildCape();
  const common=`
    uniform vec3 eye,sun,haze,zenith,ambient,key,focus;
    uniform mat3 camera,light;
    uniform vec2 fov;
    uniform float night,dusk;
    uniform highp sampler2DShadow shadows;
    float shade(vec3 p,vec3 n){
      vec3 a=light*(p-focus)*.5+.5;
      if(max(abs(a.x-.5),abs(a.y-.5))>.496)return 1.;
      a.z-=.000288+.00053*(1.-max(dot(n,sun),0.));
      vec2 o=vec2(.000178,.00013);
      return .25*(texture(shadows,a+vec3(o,0))+texture(shadows,a-vec3(o,0))+texture(shadows,a+vec3(o.y,-o.x,0))+texture(shadows,a-vec3(o.y,-o.x,0)));
    }
    vec3 fog(vec3 c,float d){return mix(c,haze,1.-exp(-max(0.,d-38.)*(.00092+smoothstep(285.,720.,d)*.00146)));}
    vec3 film(vec3 c){
      c=min(c,.875)+.125*(1.-exp(-max(c-.875,vec3(0.))*8.));
      return c+(hash(gl_FragCoord.xy)-.5)*.009;
    }
    float fb(vec2 p){return noise(p)*.54+noise(p*2.2)*.26+noise(p*4.5)*.131+noise(p*9.3)*.069;}
    float lights(vec2 p){
      vec2 q=p-vec2(-16,-24),s=p-vec2(23,-20),t=p-vec2(-32,12),u=p-vec2(22,24),a=p-vec2(0,-115);
      return night*(exp(-dot(p,p)/370.)+.64*exp(-dot(a,a)/280.)+.56*exp(-min(min(dot(q,q),dot(s,s)),min(dot(t,t),dot(u,u)))/220.));
    }
  `;
  const sky=program(`
    out vec2 uv;
    void main(){
      uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
      gl_Position=vec4(uv,1.,1.);
    }`,`
    in vec2 uv;
    out vec4 color;
    ${noise}
    ${common}
    vec3 skyColor(vec3 v){
      float h=max(0.,v.y),s=max(0.,dot(v,sun));
      vec3 c=mix(haze,zenith,1.-exp(-h*4.3));
      vec3 sunC=mix(vec3(1.,.956,.815),vec3(1.,.602,.318),dusk);
      c+=sunC*(.11*pow(s,8.)+.245*pow(s,80.)+smoothstep(.99961,.99969,s))*(1.-night);
      vec2 p=v.xz/(h+.048);
      float b=fb(p*vec2(1.02,1.53)+.36);
      b+=.185*(fb(p*7.)-.5);
      float cover=smoothstep(.52,.702,b)*smoothstep(.014,.11,h)*(1.-smoothstep(.48,.87,h)*.7);
      vec3 clouds=mix(mix(vec3(.72,.817,.87),vec3(.68,.51,.52),dusk),mix(vec3(1.,.994,.928),vec3(1.,.764,.56),dusk),smoothstep(.54,.81,b)*.78+.19*noise(p*3.));
      c=mix(c,clouds*mix(vec3(1.),vec3(.203,.235,.39),night),cover*.89);
      c+=night*step(.9982,hash(floor(v.xy*325.+v.z*518.)))*max(0.,h);
      return c;
    }
    void main(){
      vec3 v=camera*normalize(vec3(uv*fov,-1.));
      float t=-eye.y/min(-.00001,v.y);
      gl_FragDepth=1.;
      if(v.y>=0.||t>4800.){color=vec4(film(skyColor(v)),1.);return;}
      vec3 world=eye+v*t;
      vec2 p=world.xz;
      float depth=dot(world-eye,-camera[2]);
      gl_FragDepth=min(1.,1.00003-.19/depth);
      float coast=p.x-119.+28.*sin(p.y*.012)+19.*sin(p.y*.024+4.)+(fb(p*.019)-.5)*36.;
      coast=min(coast,p.x-88.);
      coast=max(coast,(p.y-172.)*.48+31.*sin(.019*p.x)+18.*noise(p*.029));
      float inlet=48.-length((p-vec2(39.,105.))*vec2(.42,1.45));
      coast=max(coast,inlet+noise(p*.082)*6.);

      coast=min(coast,235.+.036*p.x-443.*fb(p*.0034)+max(0.,min(329.-p.x,325.-p.y))*1.7);
      coast=min(coast,365.-p.x+fb(p*.018)*65.);
      vec3 c;
      if(coast>0.){
        float wave=noise(p*vec2(.4,2.4))+noise(p*vec2(.06,.79))*.88-1.;
        float glitter=max(0.,dot(reflect(v,normalize(vec3(.051*wave,1.,.145*wave))),sun));
        c=mix(vec3(.204,.679,.709),vec3(.093,.437,.616),smoothstep(0.,66.,coast));
        c+=wave*.082+.19*(1.-smoothstep(.12,1.5,abs(coast-1.5-wave)));
        c=mix(c,haze,.57*pow(1.+v.y,5.));
        c*=ambient+key*.638;
        c+=.064*smoothstep(.45,.83,noise(p*vec2(.37,1.73)))*smoothstep(.29,.63,noise(p*.076));
        c+=.172*(1.-smoothstep(0.,1.07,abs(coast-6.+2.1*wave)))*noise(p*.16);
        c+=vec3(1.,.8,.54)*pow(glitter,148.)*1.6;
      }else{
        vec2 a=mat2(.75,-.66,.66,.75)*p;
        float macro=fb(a*.078+noise(a*.043)*.84),tiny=noise(p*.64),k=fb(p*.0116);
        macro=mix(macro,noise(p*.027+noise(a*.015)*1.4),.365);
        c=mix(vec3(.141,.371,.178),vec3(.671,.712,.309),macro*.833+k*.285);
        c*=.881+tiny*.186+.079*(hash(gl_FragCoord.xy)-.5);
        c=mix(c,vec3(.246,.421,.278),smoothstep(126.,310.,length(p))*(.47+.48*k));
        c=mix(c,vec3(.843,.784,.591),smoothstep(-10.,-1.,coast+tiny*2.));
        float l=shade(world,vec3(0,1,0));
        c*=(ambient+key*.66*l)+lights(p)*.42;
      }
      color=vec4(film(fog(c,t)),1.);
    }`);
  const vtx=`
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec4 surface;
    uniform mat4 model;
    uniform vec3 eye,focus;
    uniform mat3 camera,light;
    uniform vec2 fov;
    uniform int pass;
    out vec3 N,P;
    out vec4 mat;
    void main(){
      P=(model*vec4(pos,1.)).xyz;
      N=mat3(model)*normal; mat=surface;
      vec3 q=transpose(camera)*(P-eye);
      gl_Position=pass==1?vec4(light*(P-focus),1.):vec4(q.xy/fov,-q.z*1.00006-.38,-q.z);
    }`;
  const depth=program(vtx,'out vec4 c;void main(){c=vec4(1.);}');
  const shader=program(vtx,`
    in vec3 N,P;
    in vec4 mat;
    out vec4 color;
    ${noise}
    ${common}
    void main(){
      vec3 n=normalize(N),v=normalize(eye-P);
      if(dot(v,n)<0.)n=-n;
      int m=int(mat.a+.5);
      vec3 a=mat.rgb;
      float dist=length(P-eye),nl=max(0.,dot(sun,n)),sh=shade(P,n);
      float occ=1.-.22*exp(-max(0.,P.y)*.87)*(1.-max(n.y,0.));
      if(m==3||m==4){
        vec2 p=P.xz+P.y*vec2(.7,1.);
        float b=fb(p*.48);
        a*=.825+.274*b+.093*(noise(p*8.)-.5);
        if(m==4){
          vec2 q=abs(fract(p/4.+.5)-.5)*4.;
          a*=.83+.155*smoothstep(0.,.044+dist*.00038,min(q.x,q.y))+.056*hash(floor(p*.25));
        }
        float soot=exp(-dot(P.xz*vec2(.096,.071),P.xz*vec2(.096,.071)));
        a*=1.-soot*(.32+.48*b);
      }
      if(m==9)a*=.945+.038*sin((P.x+P.z)*11.)+.028*noise(P.xz+P.y*.1);
      vec3 base=ambient*(.77+.23*max(n.y,0.))+.097*vec3(.91,.72,.49)*(1.-n.y)*(1.-night);
      vec3 c=a*(base+key*sh*nl)*occ;
      if(m==4||m==3){
        vec2 t=abs(P.xz-vec2(0.,-133.))-vec2(20.5,19.5);
        vec2 r=abs(P.xz)-vec2(8.2,6.98);
        float d=min(length(max(r,0.)),length(max(t,0.)));
        c*=1.-.29*exp(-d*.57);
      }
      float spec=max(dot(reflect(-v,n),sun),0.);
      c+=(m==1?.39:.053)*sh*key*pow(spec,34.);
      if(m==2){
        float refl=reflect(-v,n).y;
        c=mix(vec3(.067,.164,.216),vec3(.467,.708,.802),smoothstep(-.33,.42,refl))*(.5+.52*sh)*(1.-night*.8);
        c+=pow(spec,40.)*.53;
        if(night>.5){
          float pane=hash(floor((P.xz+.04)*.29)+floor(P.y*.24));
          if((P.y>1.4 && P.y<2.4)||P.y>33.||P.y>4.&&pane>.34)
            c=mix(vec3(.81,.47,.223),vec3(1.,.818,.536),pane);
        }
      }
      if(m==10)c=a*(ambient+key*(.287+.697*nl)*sh);
      float area=lights(P.xz)*(.61+.32*max(n.y,0.));
      c+=a*area*vec3(1.02,.886,.72)*(.68+.27*max(-n.y,0.)+.21*max(0.,-n.x));
      if(night>.5&&m!=2)c+=vec3(.99,.566,.227)*.25*(1.-smoothstep(0.,4.,P.y))*exp(-abs(P.z+112.)*.21);
      if(m==6)c=mix(vec3(.92,.94,.878),vec3(1.8,1.35,.815),night);
      if(m==7)c=vec3(1.36,.262,.095);
      color=vec4(film(fog(c,dist)),1.);
    }`);
  const fb=gl.createFramebuffer(),map=gl.createTexture(),S=3072;
  gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,S,S);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow framebuffer unavailable');
  const glow=program(`
    uniform vec3 eye,source;
    uniform mat3 camera;
    uniform vec2 fov;
    uniform float radius;
    out vec2 uv;
    void main(){
      uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
      vec3 q=transpose(camera)*(source-eye);
      q.xy+=uv*radius;
      q.z+=.48;
      gl_Position=vec4(q.xy/fov,-q.z*1.00006-.38,-q.z);
    }`,`
    in vec2 uv;
    uniform float red;
    out vec4 color;
    void main(){
      float a=length(uv);
      float l=(exp(-a*6.)*.72+.32*exp(-a*a*5.2))*(1.-smoothstep(.76,1.,a));
      color=vec4(mix(vec3(.68,.493,.27),vec3(1.,.145,.046),red)*l,0.);
    }`);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  [3,3,4].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,48,[0,12,24][i])});
  let size=0;
  for(const g of nodes){g.offset=size/12;g.count=g.data.length/12;size+=g.data.length}
  gl.bufferData(gl.ARRAY_BUFFER,size*4,gl.STATIC_DRAW);
  for(const g of nodes){gl.bufferSubData(gl.ARRAY_BUFFER,g.offset*48,new Float32Array(g.data));g.data=null}
  const loc=(p,k)=>gl.getUniformLocation(p,k);
  let cached=null;
  function draw(cam){
    const ratio=clamp(Math.sqrt(2270000/(canvas.clientWidth*canvas.clientHeight)),1,1.65);
    const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
    if(!w||!h)return;
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
    const {yaw,pitch,center,distance,mode,ship}=cam;
    const dir=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)];
    const eye=plus(center,times(dir,distance)),right=unit(cross(Y,dir)),up=cross(dir,right);
    const camera=[...right,...up,...dir],f=Math.tan(cam.fov*PI/360);
    const [sunRay,haze,zenith,ambient,key]=[
      [[-.72,.92,.46],'c3e3ed','1763ac','6d809c','e4cfaf'],
      [[.83,.313,.53],'ffb887','414d94','7f7798','ffad65'],
      [[-.42,.73,-.48],'394872','071122','303c61','3d486d']
    ][mode];
    const sun=unit(sunRay),u=unit(cross(Y,sun)),b=cross(sun,u);
    const light=[0,1,2].flatMap(i=>[u[i]/139,b[i]/139,-sun[i]/224]);
    function uniforms(p){
      gl.useProgram(p);
      for(const [k,v] of Object.entries({sun,eye,focus:[-12,0,-35],haze,zenith,ambient,key}))
        gl.uniform3fv(loc(p,k),typeof v==='string'?rgb(v).slice(0,3):v);
      gl.uniformMatrix3fv(loc(p,'camera'),false,camera);gl.uniformMatrix3fv(loc(p,'light'),false,light);
      gl.uniform2f(loc(p,'fov'),f*w/h,f);gl.uniform1f(loc(p,'night'),+(mode===2));gl.uniform1f(loc(p,'dusk'),+(mode===1));
    }
    function pass(p,shadow){
      uniforms(p);gl.uniform1i(loc(p,'pass'),+shadow);
      for(const g of nodes){
        if(!g.count||(!ship&&g.kind==='ship'))continue;
        gl.uniformMatrix4fv(loc(p,'model'),false,transform(g,cam).flatMap((v,i)=>[...v,i===3?1:0]));
        gl.drawArrays(gl.TRIANGLES,g.offset,g.count);
      }
    }
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    const signature=[mode,cam.service,cam.release,ship].join();
    if(signature!==cached){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,S,S);gl.clear(gl.DEPTH_BUFFER_BIT);
      pass(depth,true);cached=signature;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    uniforms(sky);gl.drawArrays(gl.TRIANGLES,0,3);pass(shader,false);
    if(mode===2){
      uniforms(glow);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
      for(const g of nodes)if(ship||g.kind!=='ship'){
        const m=transform(g,cam);
        for(const [x,y,z,r,b] of g.halos){
          gl.uniform3fv(loc(glow,'source'),point(m,[x,y,z]));
          gl.uniform1f(loc(glow,'red'),b);gl.uniform1f(loc(glow,'radius'),r);
          gl.drawArrays(gl.TRIANGLES,0,3);
        }
      }
      gl.depthMask(true);gl.disable(gl.BLEND);
    }
  }
  return {draw,gl};
}
