// GLSL shared by sky, water, glass and the patched PBR materials
export const SKY = /* glsl */`
uniform sampler2D tSky; uniform vec3 uSunDir; uniform float uDay, uDusk, uNight, uTime, uRise;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h31(vec3(i,1.)),h31(vec3(i+vec2(1,0),1.)),f.x),mix(h31(vec3(i+vec2(0,1),1.)),h31(vec3(i+vec2(1,1),1.)),f.x),f.y); }
float fbm(vec2 p){ return .5*vn(p)+.25*vn(p*2.03+3.1)+.125*vn(p*4.1+7.7)+.0625*vn(p*8.3+1.9); }
uniform float uCloud; uniform sampler2D tCloud;
float cirrus(vec3 d,float el){ if(uCloud<=0.) return 0.; return textureLod(tCloud,.5+.5*d.xz/(1.+max(d.y,0.)),0.).r; }      // drawn once by CLOUD_FS (stereographic view of the upper half of the sky)
vec3 skyColor(vec3 d, float disc){
  vec3 c=vec3(0.); float el=max(d.y,0.);
  if(uDay>0.){
    float a=atan(d.z,d.x), s=atan(uSunDir.z,uSunDir.x); vec2 uv=vec2(fract(.5+(a-s)/6.2831853), .5+asin(clamp(max(d.y,.004),-1.,1.))/3.14159265);
    vec3 t=textureLod(tSky,uv,0.).rgb*3.; float gl=dot(t,vec3(.2126,.7152,.0722)); t=max(gl+(t-gl)*1.50,0.)*mix(.95,.66,smoothstep(.08,.65,el)); float mg=max(dot(d,uSunDir),0.); t*=mix(mix(vec3(.50,.565,.70),vec3(.42,.51,.80),smoothstep(.02,.45,el)),vec3(.47,.56,.68),pow(mg,5.)*.85); c+=uDay*t;      // clear north-east summer sky: deeper blue than the scan
    c=mix(c,uDay*vec3(.80,.86,.94)*(.75+.5*mg),cirrus(d,el)*.62); c=mix(c,uDay*vec3(.80,.83,.87)*(.62+.30*smoothstep(.0,.6,el)),clamp(uCloud-1.6,0.,1.)*.96);      // thin high cloud; above 1.6 a closed grey sky
    float m=max(dot(d,uSunDir),0.); c+=uDay*disc*(vec3(1.,.9,.72)*40.*smoothstep(.99988,.99996,m)+vec3(1.,.85,.6)*.5*pow(m,900.));
  }
  if(uDusk>0.){
    vec2 hd=normalize(d.xz+1e-5); float w=clamp(.5+.5*dot(hd,normalize(uSunDir.xz+1e-5)),0.,1.);      // rounding below 0 gave one invalid pixel opposite the sun, which blackened every reflection
    float pw=mix(4.,11.,uRise), m=max(dot(d,uSunDir),0.), b=smoothstep(.16,.0,abs(el-.13+.05*sin(d.z*5.+d.x*2.)))*smoothstep(.40,.70,vn(vec2(atan(d.z,d.x)*5.,el*46.)))*.5;
    vec3 r=mix(mix(vec3(.50,.47,.52),vec3(1.70,.92,.42),pow(w,pw)),mix(vec3(.30,.38,.52),vec3(.62,.58,.54),pow(w,pw)),smoothstep(.0,.24,el)); r=mix(r,vec3(.105,.175,.34),smoothstep(.10,.75,el)); r+=vec3(1.3,.62,.22)*pow(m,14.)*.55+vec3(1.4,.85,.45)*pow(m,160.)*.9; r=mix(r,mix(vec3(1.35,.72,.50),vec3(.95,.74,.62),uRise)*(.45+.7*w),b*mix(1.,.55,uRise));
    r=mix(r,mix(vec3(.98,.70,.66),vec3(.36,.52,.82),smoothstep(.03,.40,el))*mix(1.,.72,smoothstep(.4,.95,el)),uRise*(1.-w)*.92); r=mix(r,mix(vec3(.92,.66,.66),vec3(1.5,.90,.60),w),cirrus(d,el)*.60);      // pink and blue opposite the rising sun, lit cloud
    c+=uDusk*(r*mix(.92,1.25,uRise)*.62+disc*vec3(1.,.72,.40)*26.*smoothstep(.99985,.99995,m));
  }
  if(uNight>0.){
    vec3 g=mix(vec3(.049,.046,.043),vec3(.013,.015,.020),smoothstep(0.,.5,el)); vec2 cp=d.xz/(d.y+.14)*1.1+uTime*.0012; vec2 cq=mat2(.8,.6,-.6,.8)*cp+.22*vec2(sin(cp.y*1.9+1.),sin(cp.x*1.6+2.))+7.; float cl=smoothstep(.12,.98,fbm(cq)+.055*(vn(mat2(.6,.8,-.8,.6)*cq*17.)-.5)+.035*(vn(cq*36.)-.5)), mo=pow(max(dot(d,uSunDir),0.),6.); g+=mix(vec3(.043,.041,.039),vec3(.140,.138,.134),mo)*cl*min(uCloud,1.)*(.74+.26*fbm(cq*2.6+3.))*smoothstep(-.02,.2,el); g+=vec3(.060,.046,.024)*exp(-max(el,0.)*9.)*smoothstep(-.3,.9,d.x)*min(uCloud,1.);      // glow of the town across the bay under the clouds
    vec3 q=floor(d*150.), fq=d*150.-q-.5; float r=h31(q); vec3 off=(vec3(h31(q+7.),h31(q+13.),h31(q+29.))-.5)*.6; float st=smoothstep(.9965,1.,r)*step(cl,.02)*smoothstep(.20,.05,length(fq-off))*step(.02,d.y)*1.6*pow(1.-smoothstep(.0,.16,cl),3.); g+=disc*st*vec3(.8,.9,1.)*.8*(.7+.3*sin(uTime*2.+r*900.));
    float m=max(dot(d,uSunDir),0.); g+=disc*(vec3(1.,.97,.9)*3.*smoothstep(.99990,.99994,m)+vec3(.25,.3,.4)*.10*pow(m,350.)); c+=uNight*g*mix(.22,1.,min(uCloud,1.));
  }
  return dot(c,vec3(1.))<1e4?max(c,0.):vec3(0.);
}`;
export const DOME_VS = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
export const DOME_FS = SKY + `varying vec3 vD; uniform vec3 uHaze; uniform float uYard; void main(){ vec3 d=normalize(vD); vec3 c=skyColor(d,1.); c=mix(c,uHaze,smoothstep(.075,-.01,d.y)*.72); c*=mix(vec3(1.),vec3(.96,1.03,.98),min(uYard*2.,1.))/(1.+.85*uYard); gl_FragColor=vec4(c,1.); }`;
/** calm bay: wind ripples in patches, colour by depth and view angle, no surf. tShore: x of the shore line by z */
export const WATER_VS = `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const WATER_FS = (np) => SKY + `
#define NP ${np}
uniform sampler2D tWaves,tShore; uniform vec3 uHaze,uSunCol,uAmb,uWater; uniform float uFog; varying vec3 vP;
vec3 tx(vec2 p){ return texture2D(tWaves,p).xyz*2.-1.; }
#if NP > 0
uniform vec4 uPile[NP],uDock;      // piles: x, z, radius, top. dock: foot of the pier (x, z) and its direction
float slab(vec3 o,vec3 d,vec3 a,vec3 b){ vec3 q=1./(d+vec3(1e-5)), u=(a-o)*q, v=(b-o)*q, l=min(u,v), h=max(u,v); float n=max(max(l.x,l.y),l.z), f=min(min(h.x,h.y),h.z); return f>max(n,0.)?max(n,0.):1e9; }
float oval(vec2 o,vec2 d,vec2 c,vec2 r){ vec2 p=(o-c)/r, q=d/r; float a=dot(q,q), b=dot(p,q), k=b*b-a*(dot(p,p)-1.); return k<0.||b>0.?1e9:max((-b-sqrt(k))/a,0.); }
/** what the ray from the water meets at the dock: colour, w = 1 when something is there */
vec4 dockHit(vec3 p,vec3 d,vec3 L){ float t=1e9; vec3 c=vec3(0.); float n=length(d.xz)+1e-5; vec2 h=d.xz/n; float sl=d.y/n;
  for(int i=0;i<NP;i++){ vec4 q=uPile[i]; vec2 e=q.xy-p.xz; float s=dot(e,h); if(s>0.&&s<t&&abs(e.x*h.y-e.y*h.x)<q.z){ float y=p.y+sl*s; if(y<q.w){ t=s; c=mix(vec3(.030,.030,.018),vec3(.27,.27,.17),smoothstep(-8.6,-7.6,y)); if(y>q.w-.02) c=vec3(.75); } } }
  mat2 m=mat2(uDock.z,uDock.w,-uDock.w,uDock.z); vec2 o2=(p.xz-uDock.xy)*m/.3048, d2=h*m; vec3 o=vec3(o2.x,p.y/.3048,-o2.y), r=vec3(d2.x,sl,-d2.y); float k;
  k=slab(o,r,vec3(49.,-21.9,-2.3),vec3(104.7,-21.,2.3))*.3048; if(k<t){ t=k; c=vec3(.040,.028,.018); }
  k=slab(o,r,vec3(119.,-29.5,-4.2),vec3(141.4,-26.,4.))*.3048; if(k<t){ t=k; c=mix(vec3(.02),vec3(.36),step(-26.5,o.y+r.y*k/.3048)); }
  k=slab(o,r,vec3(121.,-25.1,5.9),vec3(132.6,-24.6,21.))*.3048; if(k<t){ t=k; c=abs(r.y)>.01&&o.y+r.y*k/.3048<-25.05?vec3(.025):vec3(.40); }
  k=oval(o.xz,r.xz,vec2(116.,-11.6),vec2(18.8,4.75)); if(k<1e8){ float w=clamp((o.y+r.y*k+29.)/4.,0.,1.); k=oval(o.xz,r.xz,vec2(117.4-1.4*w,-11.6),vec2(mix(16.2,18.8,w),mix(3.7,4.75,w))); float y=o.y+r.y*k; if(k*.3048<t&&y<-24.7){ t=k*.3048; c=mix(vec3(.30),vec3(.012,.028,.085),smoothstep(-28.85,-28.75,y)); c=mix(c,vec3(.80),smoothstep(-25.4,-25.2,y)); } }
  k=oval(o.xz,r.xz,vec2(117.5,-11.6),vec2(8.5,4.)); { float y=o.y+r.y*k; if(k*.3048<t&&y<-20.6){ t=k*.3048; c=mix(vec3(.10,.14,.16),vec3(.8),smoothstep(-21.2,-21.,y)+1.-smoothstep(-23.6,-23.4,y)); } }
  return vec4(c*L,step(t,1e8)); }
#endif
void main(){
  vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; float sx=texture2D(tShore,vec2((vP.z+120.)/240.,.5)).r, off=vP.x-sx;
  vec2 p=vP.xz; vec3 a=tx(p*.085+vec2(-uTime*.020,uTime*.013))+tx(p*.21+vec2(-uTime*.031,-uTime*.017))+tx(p*.017+vec2(-uTime*.004,uTime*.003))*.8; if(dist<32.) a+=tx(p*1.7+vec2(uTime*.07,-uTime*.05))*.55*smoothstep(32.,8.,dist); if(dist<70.) a+=tx(p*.62+vec2(-uTime*.05,uTime*.04))*.7*smoothstep(70.,20.,dist);
  float gust=.45+.75*smoothstep(.32,.68,fbm(p*vec2(.0052,.0021)+uTime*.006)); float k=.115*gust*mix(1.,.55,smoothstep(150.,2500.,dist))*mix(.55,1.,smoothstep(-1.,18.,off+4.));
  vec3 N=normalize(vec3(a.x*k,1.,a.y*k)); float ndv=max(dot(N,V),.0);
  // rough water seen at a flat angle shows its facing slopes: reflects higher sky, weaker
  float F=.02+.98*pow(1.-max(ndv,.02),5.)/(1.+22.*k*smoothstep(0.,.35,1.-V.y)*.55); F=min(F,.62);
  vec3 R=reflect(-V,N); R.y=abs(R.y)+.05+.16*k*8.*smoothstep(40.,900.,dist); vec3 refl=skyColor(normalize(R),0.);
  { vec3 q=reflect(-V,normalize(N*vec3(.6,1.,.6))); q.y=abs(q.y)+.01; float n=length(q.xz)+1e-4, hx=q.x/n; if(hx<-.12&&off<90.){ float t=(max(off,0.)+3.)/-hx, z=vP.z+q.z/n*t, y=q.y/n*t, top=5.6+4.2*vn(vec2(z*.10,3.))+1.6*vn(vec2(z*.45,7.)); vec3 b=mix(vec3(.17,.16,.135),vec3(.030,.044,.017)*(.6+.9*vn(vec2(z*.7,y*.9))),smoothstep(.7,1.6,y)); refl=mix(refl,b*(uSunCol*.22+uAmb),smoothstep(top+.8,top-.8,y)*smoothstep(90.,45.,off)*.92); } }      // the planted bank and its stones, seen in the water from the dock
#if NP > 0
  if(distance(vP.xz,uDock.xy+uDock.zw*26.)<48.){ vec3 q=reflect(-V,normalize(N*vec3(.55,1.,.55))); q.y=abs(q.y); vec4 h=dockHit(vP,q,uSunCol*.16+uAmb); refl=mix(refl,h.rgb,h.w*.94); }
#endif

  // close by one sees each ripple: the side turned to the viewer shows the dark water, the far side the bright sky
  float rp=dot(vec2(a.x,a.y),normalize(V.xz+1e-4))*smoothstep(60.,6.,dist); refl*=1.-clamp(rp*.55,-.7,.45); F*=1.-clamp(rp*.60,-1.1,.55);
  float dep=max(off,0.); vec3 body=mix(vec3(.105,.120,.085),vec3(.014,.042,.060),smoothstep(0.,5.,dep)); body=mix(body,vec3(.006,.025,.056),smoothstep(3.,22.,dep)); body*=1.+.55*(fbm(p*.33+a.xy*.25)-.5)*smoothstep(80.,10.,dist)-.30*clamp(rp,-1.,1.); vec3 light=uSunCol*.30+uAmb; vec3 c=mix(body*light,refl,F);
  vec3 Hv=normalize(V+uSunDir); float s=pow(max(dot(N,Hv),0.),mix(900.,260.,smoothstep(20.,600.,dist))); c+=uSunCol*s*mix(2.4,1.3,smoothstep(20.,600.,dist));
  // boats' and lamps' lights are far too weak to matter by day. thin line of foam and wet edge at the stones
  float e=off+.25*sin(uTime*.6+vP.z*.4)+.8*vn(vP.xz*.8); float foam=smoothstep(.9,.2,abs(e-.6))*smoothstep(.42,.7,fbm(vP.xz*2.2-uTime*.07)); c=mix(c,vec3(.7,.74,.75)*light,foam*.55);
  float al=smoothstep(-.6,2.2,off+.25*sin(uTime*.6+vP.z*.4)); c=mix(c,uHaze,1.-exp(-pow(dist*uFog,2.)));
  gl_FragColor=vec4(c,al);
}`;
/** window panes: sharp reflection of the surroundings (one picture taken on the deck, one in the garden; the deck one exists per state, the garden one shows the house as it is today), a dim room behind */
export const GLASS_VS = `varying vec3 vP,vN; varying vec2 vU; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const GLASS_FS = (diss) => SKY + `
varying vec3 vP,vN; varying vec2 vU; uniform samplerCube tDeckB,tDeckA,tOut,tSouth; uniform vec3 uSunCol,uDeckPos,uHaze; uniform float uState,uTintG,uFog,uShow,uMirK; uniform sampler2D tMir; uniform mat4 uMirM; uniform vec4 uMirP; ${diss ? 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }' : ''}
void main(){ ${diss ? 'if(ign(gl_FragCoord.xy)>uShow) discard;' : ''}
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N; vec3 Nf=N; float id=dot(floor(N*8.+.5),vec3(.37,.11,.53));      // one value per wall direction; the tilt below changes smoothly, a grid in space broke reflections inside a pane
  vec2 q=abs(N.x)>.7?vP.zy:abs(N.y)>.7?vP.xz:vP.xy; vec3 w=vec3(vn(q*1.7+id*9.)-.5,vn(q*1.3+id*5.+4.)-.5,vn(q*1.5+7.)-.5); N=normalize(N+w*.012+(vec3(vn(q*.45+id*7.+2.),vn(q*.40+id*5.+13.),vn(q*.43+id*3.+29.))-.5)*.014);
  float F=.045+.955*pow(1.-clamp(dot(N,V),0.,1.),5.); F=min(F*1.7+.085,.9);      // two panes, coated
  vec3 R=reflect(-V,N);
  bool sth=vP.x<-4.6&&vP.z>-5.8&&vP.x>-32.&&(Nf.z>.5||Nf.x<-.5||vP.z>-.2); float dk=sth?0.:smoothstep(13.,8.,length((vP-uDeckPos)*vec3(1.,.9,.8))); vec3 rd=vec3(0.),ro; vec3 bx=vP+R*7.-uDeckPos; vec3 Rd=normalize(mix(R,bx,.55)); vec3 f=vec3(-1.,1.,1.);
  ro=sth?textureLod(tSouth,R*f,0.).rgb:textureLod(tOut,R*f,0.).rgb;      // windows of the south side: picture taken on the south lawn
  if(dk>0.){ vec3 A=vec3(0.),B=vec3(0.); if(uState<1.) B=textureLod(tDeckB,Rd*f,0.).rgb; if(uState>0.) A=textureLod(tDeckA,Rd*f,0.).rgb; rd=mix(B,A,uState); }
  vec3 r=mix(ro,rd,dk); if(uMirK>0.&&dot(Nf,uMirP.xyz)>.995&&abs(dot(vP,uMirP.xyz)-uMirP.w)<.075){ vec4 m=uMirM*vec4(vP,1.); vec2 s=m.xy/m.w+w.xy*.012; r=mix(r,texture2D(tMir,clamp(s,.002,.998)).rgb,uMirK); }      // true mirror image for the pane group that fills most of the view
  r=min(r,vec3(6.)); if(N.y<-.7) F*=.35;      // skylight from below: the bright sky drowns the reflection
  if(N.y>.7){ F*=1.25; r=skyColor(normalize(vec3(R.x,max(R.y,.03),R.z)),0.); float g=dot(r,vec3(.3,.6,.1)); r=mix(vec3(g),r,.8); r=mix(r*.55,vec3(1.35,1.38,1.42)*max(g,.02),smoothstep(.36,.66,fbm(R.xz/(R.y+.25)*1.5+vP.xz*.10+5.))*(1.-uNight)); } if(R.y>.02){ vec2 k=R.xz/(R.y+.35)*1.7+vP.xz*.03; r*=mix(1.,.74+.62*smoothstep(.30,.78,fbm(k+3.)),smoothstep(.02,.30,R.y)*(1.-uNight)); } float sp=pow(max(dot(N,normalize(V+uSunDir)),0.),2600.);
  float a=clamp(F+uTintG,0.,1.); vec3 c=r*F+uSunCol*sp*3.*step(.0,dot(N,uSunDir)); float fg=1.-exp(-pow(length(cameraPosition-vP)*uFog,2.)); c=mix(c,uHaze*a,fg); gl_FragColor=vec4(c,a); }`;
export const FLAME_VS = `varying vec2 vU; varying float vS; void main(){ vU=uv; vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; vS=c.x*7.3+c.z*3.1; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 s=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),1.); vec3 w=c+r*position.x*s.x+vec3(0.,position.y*s.y,0.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const FLAME_FS = SKY + `varying vec2 vU; varying float vS; uniform float uOn; void main(){ vec2 u=vU; float x=u.x*2.-1.; float t=uTime*1.35+vS; float n=fbm(vec2(x*1.6+vS,u.y*2.2-t*1.9)), n2=vn(vec2(vS,t*1.1)); float sh=x+(.35*(vn(vec2(u.y*2.6-t*1.6,vS))-.5))*u.y*2.; float w=mix(.62,.05,pow(u.y,.8))*(.75+.5*n2); float f=smoothstep(w,w*.25,abs(sh))*smoothstep(1.02,.25,u.y+n*.75-.18)*smoothstep(0.,.05,u.y); vec3 c=mix(vec3(1.5,.30,.04),vec3(2.4,1.5,.55),f*f); gl_FragColor=vec4(c*f*1.9*uOn,0.); }`;
/** hue-preserving shoulder: white paint in the sun lands near sRGB 240, highlights roll off to white */
export const TONEMAP = `uniform vec3 uGrade; uniform float uSat,uFilm; vec3 CustomToneMapping( vec3 color ) {
 color=max(color*toneMappingExposure*uGrade,0.); float m=max(color.r,max(color.g,color.b))+1e-5;
 float x=m*m*1.06/(m+.055); x=min(x,m); const float A=.60; float f=x<A?x:A+(1.-A)*(1.-exp(-(x-A)/(1.-A)*.92));
 color*=f/m; float g=1.-1./(.45*max(m-f,0.)+1.); color=mix(color,vec3(f),g); float l=dot(color,vec3(.2126,.7152,.0722)); color=max(l+uSat*(color-l),0.);
 if(uFilm>0.){ vec3 c=color; float n=max(c.r,max(c.g,c.b))+1e-5, y=n<.42?.42*pow(n/.42,1.17):n; y=y<.52?y:.52+.44*(1.-exp(-(y-.52)/.44))/(1.-exp(-1.09)); c*=y/n; l=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(vec3(.970,.995,1.045),vec3(1.018,1.,.972),smoothstep(.04,.55,l)); color=mix(color,c,uFilm); }
 return clamp(color,0.,1.); }`;

export const CLOUD_FS = `precision highp float; uniform float uCloud; varying vec2 v;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h31(vec3(i,1.)),h31(vec3(i+vec2(1,0),1.)),f.x),mix(h31(vec3(i+vec2(0,1),1.)),h31(vec3(i+vec2(1,1),1.)),f.x),f.y); }
float fbm(vec2 p){ return .5*vn(p)+.25*vn(p*2.03+3.1)+.125*vn(p*4.1+7.7)+.0625*vn(p*8.3+1.9); }
float fb6(vec2 p){ float a=.5,r=0.; for(int i=0;i<7;i++){ r+=a*vn(p); p=mat2(1.62,1.18,-1.18,1.62)*p+3.7; a*=.56; } return r*.9; }
float cirrus0(vec3 d,float el){ if(uCloud<=0.) return 0.; vec2 q=d.xz/(d.y+.20)*1.5, k0=vec2(dot(q,vec2(.82,.57)),dot(q,vec2(-.57,.82))); float up=smoothstep(.62,.86,el), w=0.; for(int i=0;i<2;i++){ vec2 k=k0*(i==0?vec2(1.,1.55):vec2(1.15,1.2)); k+=.35*vec2(vn(k*1.3+2.),vn(k*1.4+9.)); float big=fb6(k*.9+4.3); w+=(i==0?1.-up:up)*(big+(i==0?.16:.24)*(fb6(vec2(k.x*(i==0?3.2:9.),k.y*(i==0?6.5:15.))+big*(i==0?1.3:3.5))-.5)); }      // broken fair-weather wisps: patches that dissolve into small tufts
  return pow(smoothstep(.50,.80,w),.85)*smoothstep(.62-.22*uCloud,1.02-.22*uCloud,vn(q*.42+5.)*.7+vn(q*1.1+1.)*.3)*smoothstep(.03,.20,el)*min(uCloud,1.)*1.25; }
void main(){ vec2 p=v*2.-1.; float r=dot(p,p); vec3 d=vec3(2.*p.x,max(1.-r,0.),2.*p.y)/(1.+r); gl_FragColor=vec4(cirrus0(d,d.y)); }`;
