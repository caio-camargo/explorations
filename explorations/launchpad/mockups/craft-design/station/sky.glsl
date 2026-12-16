    float fBm(vec2 p){
      float a=.5,q=0.;
      for(int i=0;i<7;i++){
        q+=a*noise(p);
        p=mat2(1.66,-1.23,1.23,1.66)*p+vec2(37.,-9.);
        a*=.52;
      }
      return q;
    }
    vec3 orbit(vec2 p){
      vec2 px=p*dim.y;
      vec3 space=mix(vec3(.012,.023,.051),vec3(.033,.056,.102),smoothstep(-.25,.86,-p.x+.2*p.y));
      for(int i=0;i<2;i++){
        vec2 q=px/(i==0?15.:46.);
        vec2 g=floor(q);
        float v=hash(g);
        float f=length((fract(q)-.23-.52*vec2(hash(g+42.),hash(g-55.)))*(i==0?15.:46.));
        space+=step(.88,v)*(.16+.69*hash(g+8.))*exp(-f*f*(i==0?3.6:1.1))*vec3(.82,.92,1.);
      }
      vec2 l=p-vec2(.54,-2.77);
      float d=2.59-length(l);
      float glow=exp(-abs(d)*27.);
      vec3 halo=vec3(.083,.31,.78)*glow+vec3(.51,.68,.79)*exp(-abs(d)*177.);
      if(d<-.001)return space+halo;
      float rad=sqrt(max(.0,d)+.005);
      vec2 q=vec2(atan(l.x,l.y)*16.,rad*8.);
      q+=.28*vec2(noise(q*1.09),noise(q+2.8));
      float earth=fBm(q*.74+22.);
      float shore=smoothstep(.546,.584,earth);
      float edge=exp(-abs(earth-.551)*60.);
      vec3 ocean=mix(vec3(.026,.115,.26),vec3(.073,.266,.46),noise(q*1.35));
      vec3 ground=mix(vec3(.132,.254,.222),vec3(.29,.302,.226),fBm(q*7.));
      vec3 albedo=mix(ocean,ground,shore)+edge*vec3(.022,.104,.107);
      vec2 w=vec2(q.x*1.62,q.y*2.44);
      float z=fBm(w*.41+vec2(96.,3.));
      float f=fBm(w*2.1+vec2(z*4.,-z*3.));
      float c=smoothstep(.398,.75,f*.71+z*.29+noise(w*22.)*.054);
      albedo=mix(albedo,vec3(.803,.881,.946),c*.86);
      albedo=mix(albedo,vec3(.214,.475,.8),.62*exp(-d*12.));
      albedo*=1.-.45*smoothstep(.06,1.18,p.x);
      vec3 planet=albedo+halo*.56;
      return mix(space+halo,planet,smoothstep(-.001,.001,d));
    }
