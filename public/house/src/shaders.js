// GLSL shared by the sky dome, ocean, pool and the patched PBR materials.
export const SKY = /* glsl */`
uniform sampler2D tSky; uniform vec3 uSunDir; uniform float uDay, uDusk, uNight, uTime, uRise;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float kn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h31(vec3(i,1.)),h31(vec3(i+vec2(1,0),1.)),f.x),mix(h31(vec3(i+vec2(0,1),1.)),h31(vec3(i+vec2(1,1),1.)),f.x),f.y); }
vec3 skyColor(vec3 d, float disc){
  vec3 c=vec3(0.);
  float el=max(d.y,0.);
  if(uDay>0.){
    float a=atan(d.z,d.x), s=atan(uSunDir.z,uSunDir.x);
    vec2 uv=vec2(fract(.5+(a-s)/6.2831853), .5+asin(clamp(max(d.y,.004),-1.,1.))/3.14159265);
    vec3 t=textureLod(tSky,uv,0.).rgb*3.;
    float gl=dot(t,vec3(.2126,.7152,.0722)); t=max(gl+(t-gl)*1.58,0.)*mix(.95,.66,smoothstep(.08,.65,el)); c+=uDay*t;
    float m=max(dot(d,uSunDir),0.);
    c+=uDay*disc*(vec3(1.,.9,.72)*40.*smoothstep(.99988,.99996,m)+vec3(1.,.85,.6)*.5*pow(m,900.));
  }
  if(uDusk>0.){
    vec2 hd=normalize(d.xz+1e-5); float w=mix(.5-.5*hd.x,.5+.5*dot(hd,normalize(uSunDir.xz+1e-5)),uRise);      // afterglow in the west, or sunrise where the sun comes up
    vec3 hor=mix(vec3(.52,.30,.36),vec3(1.25,.50,.16),w*w), mid=mix(vec3(.21,.20,.36),vec3(.42,.27,.33),w), zen=vec3(.045,.07,.17);
    vec3 g=mix(hor,mid,smoothstep(.0,.22,el)); g=mix(g,zen,smoothstep(.12,.75,el));
    if(uRise>0.){ float m=max(dot(d,uSunDir),0.), b=smoothstep(.16,.0,abs(el-.13+.05*sin(d.z*5.+d.x*2.)))*smoothstep(.40,.70,kn(vec2(atan(d.z,d.x)*5.,el*46.)))*.5; vec3 r=mix(mix(vec3(1.05,.66,.46),vec3(1.75,.88,.38),w*w),vec3(.46,.50,.62),smoothstep(.0,.30,el)); r=mix(r,vec3(.16,.25,.46),smoothstep(.15,.85,el)); r+=vec3(1.3,.62,.22)*pow(m,14.)*.55+vec3(1.4,.85,.45)*pow(m,160.)*.9; r=mix(r,vec3(1.35,.72,.50)*(.55+.6*w),b); g=mix(g,r*1.25,uRise); g+=uRise*disc*vec3(1.,.80,.50)*30.*smoothstep(.99985,.99995,m); }
    c+=uDusk*g*.62;
  }
  if(uNight>0.){
    vec3 g=mix(vec3(.014,.020,.036),vec3(.0035,.006,.015),smoothstep(0.,.5,el));
    vec3 q=floor(d*150.), fq=d*150.-q-.5; float r=h31(q); vec3 off=(vec3(h31(q+7.),h31(q+13.),h31(q+29.))-.5)*.6; float st=smoothstep(.9965,1.,r)*smoothstep(.20,.05,length(fq-off))*step(.02,d.y)*1.6;
    g+=disc*st*vec3(.8,.9,1.)*.8*(.7+.3*sin(uTime*2.+r*900.));
    float m=max(dot(d,uSunDir),0.); g+=disc*(vec3(1.,.97,.9)*3.*smoothstep(.99990,.99994,m)+vec3(.25,.3,.4)*.10*pow(m,350.));
    c+=uNight*g;
  }
  return c;
}`;
export const DOME_VS = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
export const DOME_FS = SKY + `uniform float uOver; float sn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=h31(vec3(i,1.)),b=h31(vec3(i+vec2(1,0),1.)),c=h31(vec3(i+vec2(0,1),1.)),d=h31(vec3(i+vec2(1,1),1.)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
varying vec3 vD; uniform vec3 uHaze; void main(){ vec3 d=normalize(vD); vec3 c=skyColor(d,1.); if(uDay>0.&&d.y>0.){ vec2 q=vec2(atan(d.z,d.x)*4.,pow(d.y,.55)*22.); float f=.5*sn(q)+.25*sn(q*2.1+3.)+.125*sn(q*4.3+7.)+.0625*sn(q*9.1); c=mix(c,uHaze*mix(vec3(.80,.82,.87),vec3(1.14,1.12,1.10),smoothstep(.35,.75,f+.25*sn(q*3.+11.)-.12)),uOver*uDay*.80*smoothstep(.36,.62,f)*smoothstep(.0,.03,d.y)*smoothstep(.30,.10,d.y)); }      // low bands of thin cloud over the horizon
 c=mix(c,uHaze,smoothstep(.055,-.01,d.y)*.75); gl_FragColor=vec4(c,1.); }`;

const NOISE = `
uniform sampler2D tWaves;
vec3 waveN(vec2 p,float s){ vec3 a=texture2D(tWaves,p*.061*s+vec2(uTime*.013,uTime*.009)).xyz+texture2D(tWaves,p*.137*s-vec2(uTime*.017,-uTime*.011)).xyz+texture2D(tWaves,p*.021*s+vec2(-uTime*.004,uTime*.006)).xyz; a=a*2./3.-1.; return normalize(vec3(a.x,a.z*1.0,a.y)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=h31(vec3(i,1.)),b=h31(vec3(i+vec2(1,0),1.)),c=h31(vec3(i+vec2(0,1),1.)),d=h31(vec3(i+vec2(1,1),1.)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm(vec2 p){ return .5*vn(p)+.25*vn(p*2.03+3.1)+.125*vn(p*4.1+7.7)+.0625*vn(p*8.3+1.9); }`;
// surf: rollers travel toward -x (the beach), steepen and break near shore
const SURF = `
const float SHORE=113.5;
float roller(vec2 p,out float br){ float x=p.x-SHORE; float w=vn(p*vec2(.012,.018)+uTime*.02)*3.+vn(p*vec2(.03,.05))*1.1; float ph=x*.235*(1.+6./(x+22.))+uTime*.72+w; float c=.5+.5*sin(ph); float amp=.10+1.0*smoothstep(150.,55.,x)*smoothstep(-6.,30.,x)*(.55+.6*vn(vec2(p.y*.02,floor((ph-1.57)/6.2831)))); float s=pow(c,mix(2.,5.,smoothstep(120.,40.,x))); br=s*smoothstep(75.,30.,x)*smoothstep(-8.,4.,x); return s*amp; }`;
export const OCEAN_VS = SKY + NOISE + SURF + `varying vec3 vP; varying float vB; void main(){ vec4 w=modelMatrix*vec4(position,1.); float b; w.y+=roller(w.xz,b); vB=b; float x=w.x-SHORE; w.y+=.16*sin(uTime*.45+vn(w.xz*.02)*4.)*smoothstep(30.,-2.,x); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const OCEAN_FS = SKY + NOISE + SURF + `
float edgeB(float x){ return smoothstep(14.,3.,x); }      // the last metres before the sand stay white
varying vec3 vP; varying float vB; uniform vec3 uHaze,uSunCol,uAmb;
void main(){
  vec3 V=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP); float x=vP.x-SHORE;
  vec3 T=normalize(cross(dFdy(vP),dFdx(vP))); if(T.y<0.)T=-T; vec3 n=waveN(vP.xz,.55); float fl=1./(1.+dist*.006); vec3 N=normalize(T*vec3(1.6,1.,1.6)+vec3(n.x,0.,n.z)*(.18+.65*fl));
  float ndv=max(dot(N,V),.02); float F=.02+.98*pow(1.-ndv,5.); F=min(F,mix(.38,.15,smoothstep(60.,900.,dist)));
  vec3 R=reflect(-V,N); R.y=abs(R.y)+.02; vec3 refl=skyColor(normalize(R),0.);
  float depth=smoothstep(-2.,70.,x); vec3 body=mix(vec3(.25,.31,.29),vec3(.030,.128,.155),depth); body=mix(body,vec3(.010,.076,.140),smoothstep(45.,300.,x));
  body+=vec3(.10,.30,.24)*vB*.55; vec3 light=uSunCol*.30+uAmb; vec3 c=mix(body*light*1.12,refl,F);
  vec3 H=normalize(V+uSunDir); c+=uSunCol*pow(max(dot(N,H),0.),420.)*2.2;
  float f=fbm(vP.xz*vec2(1.1,.8)+vec2(uTime*.35,0.)), f2=fbm(vP.xz*vec2(3.1,2.3)-uTime*.1);
  float foam=smoothstep(.42,.95,vB*1.15+f*.35-.12)*smoothstep(.18,.5,f2+.12);
  float trail=smoothstep(62.,4.,x)*smoothstep(.31,.53,f+.12*sin(x*.33+uTime*.6+2.5*vn(vP.xz*vec2(.02,.035))))*.92; float bar=smoothstep(20.,34.,x)*smoothstep(125.,80.,x); trail=max(trail,bar*smoothstep(.33,.53,f+.16*vn(vP.xz*vec2(.05,.012)+uTime*.05))*.85); trail*=mix(.22,1.,smoothstep(.30,.62,vn(vec2(x*.17-uTime*.05+2.*vn(vP.xz*vec2(.03,.05)),vP.z*.016+4.))+.16*edgeB(x)));
  float sw=x+2.6*sin(uTime*.45+vn(vP.xz*.02)*4.)+3.2*vn(vec2(vP.z*.12,uTime*.05)); float edge=smoothstep(4.2,2.2,sw)*smoothstep(.2,.55,f2+.15);
  foam=clamp(foam+trail+edge,0.,1.); foam*=smoothstep(900.,200.,dist)*.92+.08;
  c=mix(c,vec3(.92,.95,.96)*light*(.74+.42*smoothstep(.15,.6,f2)),foam);
  float al=smoothstep(-.2,1.6,sw)*mix(.55,1.,smoothstep(0.,16.,x)); al=max(al,foam*smoothstep(-.6,.6,sw));
  c=mix(c,uHaze,1.-exp(-pow(dist*.00016,1.5)));
  gl_FragColor=vec4(c,al);
}`;
export const POOL_VS = `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const POOL_FS = SKY + NOISE + `
varying vec3 vP; uniform vec3 uSunCol,uAmb,uTint,uCubePos; uniform float uJets,uCubeOn,uWall; uniform samplerCube tCube; uniform sampler2D tPl; uniform mat4 uPlM; uniform vec2 uPl;
void main(){ vec3 V=normalize(cameraPosition-vP); vec3 n=waveN(vP.xz,mix(1.5,14.,uJets)); float k=mix(.020,.45,uJets); vec3 N=normalize(vec3(n.x*k,1.,n.z*k)); float ndv=max(dot(N,V),.02); float F=.02+.98*pow(1.-ndv,5.);
 vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 r=skyColor(R,0.);
 if(uPl.x>.5&&abs(vP.y-uPl.y)<.05){ vec4 pc=uPlM*vec4(vP,1.); vec2 pu=clamp(pc.xy/pc.w+N.xz*vec2(.55,.9),.002,.998); r=textureLod(tPl,pu,uJets*3.).rgb; }
 else if(uCubeOn>.5){ vec3 d=R; if(R.x<-.001) d=vP+R*((uWall-vP.x)/R.x)-uCubePos; r=textureCube(tCube,vec3(-d.x,d.yz)).rgb; }
 float sp=pow(max(dot(N,normalize(V+uSunDir)),0.),1400.)*6.; float Fk=mix(1.25,.72,uJets); float a=clamp(F*Fk+mix(.010,.35,uJets),0.,1.); vec3 body=uTint*(uSunCol*.22+uAmb);
 vec3 c=(r*F*Fk+body*mix(.010,.35,uJets))/max(a,1e-3)+uSunCol*sp; gl_FragColor=vec4(c,clamp(a+sp,0.,1.)); }`;
export const TV_FS = SKY + NOISE + `varying vec2 vU; uniform float uOn; void main(){ vec2 u=vU; vec3 c; float hz=.56; float t=uTime;
 if(u.y>hz){ float k=(u.y-hz)/(1.-hz); c=mix(vec3(1.,.62,.36),vec3(.20,.34,.62),pow(k,.6)); c=mix(c,vec3(1.,.8,.62),smoothstep(.5,.8,fbm(vec2(u.x*4.+t*.02,k*7.)))*.55); c+=vec3(1.,.75,.4)*smoothstep(.09,.055,distance(u*vec2(1.78,1.),vec2(1.15,hz+.07))); }
 else { float z=1./(hz-u.y+.02); float w=sin(z*2.2+t*1.4+vn(vec2(u.x*z*.7,z))*4.); c=mix(vec3(.03,.16,.24),vec3(.10,.42,.46),.5+.5*w); c+=vec3(1.,.7,.4)*smoothstep(.93,1.,vn(vec2(u.x*90.,z*9.-t*3.)))*smoothstep(.35,.0,abs(u.x-.65)); c=mix(c,vec3(1.),smoothstep(.72,.95,w)*smoothstep(8.,2.,z)*.85); }
 gl_FragColor=vec4(c*c*uOn*1.5,1.); }`;
export const FLAME_FS = SKY + NOISE + `varying vec2 vU; uniform float uOn; void main(){ vec2 u=vU; float n=fbm(vec2(u.x*26.,u.y*3.-uTime*2.6)); float n2=vn(vec2(u.x*12.,uTime*1.7)); float h=u.y/(.45+.55*n2); float f=smoothstep(1.,.0,h+n*.9-.15)*smoothstep(0.,.02,u.x)*smoothstep(1.,.98,u.x); vec3 c=mix(vec3(1.4,.30,.03),vec3(1.9,1.2,.45),f*f); gl_FragColor=vec4(c*f*2.4*uOn,f*uOn); }`;

// replaces the room probe on floors: a cone of taps through the mip chain of the mirrored view, longer along the view as on real satin finishes
/** windows as bright panels: analytic blurred reflection of up to 8 rectangles (uWA: plane, axis, centre along, centre height; uWB: half sizes, strength) */
export const WINDOW_SHEEN = `
{ vec3 wu=inverseTransformDirection(normalize(vNormal),viewMatrix), wn=normalize(mix(wu,inverseTransformDirection(normal,viewMatrix),.45)), R=reflect(normalize(vWP-cameraPosition),wn); float a2=material.roughness*material.roughness, s=0.;
 for(int i=0;i<8;i++){ vec4 A=uWA[i], B=uWB[i]; if(B.z<=0.) break; bool z=A.y>.5; float rp=z?R.z:R.x, t=(A.x-(z?vWP.z:vWP.x))/(abs(rp)<.015?(rp<0.?-.015:.015):rp); if(t<=.02) continue;
  float su=.03+t*(.24+.40*a2), sv=.02+t*(.12+1.25*a2), u=(z?vWP.x+t*R.x:vWP.z+t*R.z)-A.z, v=vWP.y+t*R.y-A.w; vec4 q=1./(1.+exp(-clamp(1.7*vec4((u+B.x)/su,(u-B.x)/su,(v+B.y)/sv,(v-B.y)/sv),-30.,30.))); s+=B.z*(q.x-q.y)*(q.z-q.w); }
 float FURN=1.; /*FURN*/
 radiance+=uWC*min(s,1.2)*occW; }      // nothing mirrors a window that a table hides : seen from the floor through the planar view, and by how little light reaches the spot

`;
// soft reflections of the two chair rows and of the sofa in the lacquered dining table (positions of GT_dining_chair*, metres)
export const TABLE_SHEEN = `
if(inverseTransformDirection(normalize(vNormal),viewMatrix).y>.7){ vec3 I=normalize(vWP-cameraPosition), R=vec3(I.x,-I.y,I.z); float zc=R.z<0.?-2.98:-1.42, t=(zc-vWP.z)/(abs(R.z)<.02?(R.z<0.?-.02:.02):R.z), u=vWP.x+t*R.x, v=vWP.y+t*R.y, su=.025+t*.07, sv=.03+t*.10, c=0.;
 float xs[14]; xs[0]=R.z<0.?32.08:32.17; xs[1]=R.z<0.?31.42:31.43; xs[2]=R.z<0.?30.78:30.72; xs[3]=R.z<0.?29.91:29.95; xs[4]=R.z<0.?29.33:29.25; xs[5]=R.z<0.?28.46:28.54; xs[6]=R.z<0.?27.85:27.83; xs[7]=R.z<0.?27.16:27.12; xs[8]=R.z<0.?26.50:26.42; xs[9]=R.z<0.?25.80:25.74; xs[10]=R.z<0.?25.20:25.03; xs[11]=R.z<0.?24.26:24.26; xs[12]=R.z<0.?23.48:23.52; xs[13]=R.z<0.?22.69:22.72;
 for(int i=0;i<14;i++){ float d=u-xs[i]; c+=1./(1.+exp(clamp((abs(d)-.225)*3./su,-20.,20.))); }
 c*=1./(1.+exp(clamp((v-7.05)*3./sv,-20.,20.)));
 float t2=(-4.5-vWP.z)/min(R.z,-.02), u2=vWP.x+t2*R.x, v2=vWP.y+t2*R.y, so=R.z<0.?1./(1.+exp(clamp((v2-7.0)*3./(.03+t2*.10),-20.,20.)))*smoothstep(25.2,25.8,u2)*smoothstep(31.8,31.2,u2):0.;
 radiance=mix(mix(radiance,vec3(.50,.46,.41)*TK,so*.7),vec3(.95,.93,.88)*TK,clamp(c,0.,1.)*.85); }
`;
// large furniture between a floor point and the window it would mirror (up to 6 boxes per room), softened with the length the ray runs inside the box
export const FURN = `vec3 iv=1./(R+vec3(1.3e-4)); for(int i=0;i<6;i++){ vec3 a=uWO[i],b=uWQ[i]; if(b.x<=a.x) break; vec3 t0=(a-vWP)*iv,t1=(b-vWP)*iv,lo=min(t0,t1),hi=max(t0,t1); float h=min(hi.x,min(hi.y,hi.z))-max(max(lo.x,max(lo.y,lo.z)),0.); FURN*=1.-.94*smoothstep(-.42,.55,h); }`;
// the bare bulbs of the card room chandelier, mirrored softly in the black boards
// daylight arriving straight from the panes: each window treated as a small bright rectangle
export const WINDOW_FILL = ` { vec3 fn=inverseTransformDirection(normalize(vNormal),viewMatrix); float e=0.; for(int i=0;i<4;i++){ vec4 A=uWA[i],B=uWB[i]; if(B.z<=0.) break; bool z=A.y>.5; vec2 p=vec2(z?vWP.x:vWP.z,vWP.y), q=mix(clamp(p,A.zw-B.xy,A.zw+B.xy),A.zw,.45); vec3 l=(z?vec3(q.x,q.y,A.x):vec3(A.x,q.y,q.x))-vWP; float d2=dot(l,l)+.02; l/=sqrt(d2); float ar=4.*B.x*B.y; e+=ar*max(dot(fn,l),0.)*(.12+abs(z?l.z:l.x))/(3.14*d2+ar)*min(B.z,1.); } lmE+=uWC*.25*e*KW; } `;
// small bright discs of the downlights in glossy surfaces
export const LAMP_GLINT = ` for(int i=0;i<6;i++){ vec4 P=uLP[i]; if(P.w<.5) break; vec3 w=P.xyz-vWP; float d2=dot(w,w), dn=w.y/sqrt(d2); vec3 l=normalize((viewMatrix*vec4(w,0.)).xyz); float nl=dot(normal,l); if(nl>0.&&dn>0.){ PhysicalMaterial gm=material; gm.roughness=clamp(material.roughness,.10,1.); reflectedLight.directSpecular+=vec3(1.,.95,.87)*uLamp*uSeen*2.6*sqrt(dn)*nl/max(d2,.4)*BRDF_GGX(l,geometryViewDir,normal,gm)*smoothstep(.02,.25,lmO); } }`;
export const BULB_SHEEN = `{ vec3 wn=inverseTransformDirection(normal,viewMatrix), R=reflect(normalize(vWP-cameraPosition),wn), L=vec3(12.40,8.22,-7.29)-vWP; float d=length(L); L/=d; vec2 q=vec2(length(cross(R,L).xz),abs(cross(R,L).y)); float hz=acos(clamp(dot(normalize(R.xz),normalize(L.xz)),-1.,1.)), vt=asin(clamp(R.y,-1.,1.))-asin(clamp(L.y,-1.,1.)); radiance+=vec3(1.,.93,.82)*7.*exp(-hz*hz/.10-vt*vt/.30)*(.35+1.3*smoothstep(.004,.03,dot(diffuseColor.rgb,vec3(.33)))); }`;
export const PLANAR_LOOKUP = `
if(uPl.x>.5 && abs(vWP.y-uPl.y)<.05){ vec4 pc=uPlM*vec4(vWP.x,uPl.y,vWP.z,1.); vec2 pu=pc.xy/pc.w; vec3 nw=inverseTransformDirection(normal,viewMatrix); pu+=nw.xz*.035;
 float ro=clamp(material.roughness,.05,1.), lod=clamp(2.1+ro*6.4,0.,6.5); vec2 st=vec2(.004,.030)*ro; vec3 q=vec3(0.); float tw=0.; for(int i=-3;i<=3;i++){ float k=float(i)/3., w=exp(-k*k*1.6); vec2 c=pu+st*vec2((mod(float(i+4),2.)<.5?1.:-1.)*(1.-.5*abs(k))*3.2,k*3.); q+=w*textureLod(tPl,clamp(c,.002,.998),lod).rgb; tw+=w; } q/=tw;
 vec2 e=smoothstep(vec2(0.),vec2(.10,.03),pu)*smoothstep(vec2(0.),vec2(.10,.03),1.-pu); e.x*=uPl.x*2.-1.; occW=mix(1.,mix(.16,1.,smoothstep(.04,.34,dot(textureLod(tPl,clamp(pu,.002,.998),5.6).rgb,vec3(.33)))),clamp(e.x*e.y,0.,1.));
 radiance=mix(radiance,min(q,vec3(6.)),clamp(e.x*e.y,0.,1.)); }
`;
// CustomToneMapping: hue-preserving shoulder (white paint lands near sRGB 240, highlights roll off to white) with a light contrast curve
export const TONEMAP = `uniform vec3 uGrade; uniform float uSat,uFilm; vec3 CustomToneMapping( vec3 color ) {
 color=max(color*toneMappingExposure*uGrade,0.); float m=max(color.r,max(color.g,color.b))+1e-5;
 float x=m*m*1.06/(m+.055); x=min(x,m); const float A=.60; float f=x<A?x:A+(1.-A)*(1.-exp(-(x-A)/(1.-A)*.92));
 color*=f/m; float g=1.-1./(.45*max(m-f,0.)+1.); color=mix(color,vec3(f),g); float l=dot(color,vec3(.2126,.7152,.0722)); color=max(l+uSat*(color-l),0.);
 if(uFilm>0.){ // film look: fuller shadows, a long soft shoulder, faintly cool shadows and warm lights
  vec3 c=color; float n=max(c.r,max(c.g,c.b))+1e-5, y=n<.42?.42*pow(n/.42,1.32):n; y=y<.52?y:.52+.44*(1.-exp(-(y-.52)/.44))/(1.-exp(-1.09)); c*=y/n; l=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(vec3(.970,.995,1.045),vec3(1.018,1.,.972),smoothstep(.04,.55,l)); color=mix(color,c,uFilm); }
 return clamp(color,0.,1.); }`;
