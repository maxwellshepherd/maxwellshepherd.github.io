import {lighting} from './finishes.js';
import {panelPrint} from './panel.js';
// One instanced surface shader for both halls. Colours here and in the
// procedural reflection rig are specified in display space.
import * as T from '../vendor/three.module.min.js';
import {film} from './film.js';
import {timber} from './timber.js';

export const surface=(hex,metal=0,shine=.25,grain=0,light=0)=>({hex,metal,shine,grain,light});
export const luminous=(hex,light=1)=>surface(hex,0,0,0,light);
export const gold=surface(0xefaf50,.91,.87), brass=surface(0xbb7835,.88,.7),
  silver=surface(0xdbe4ed,.96,.89), bronze=surface(0x97512c,.83,.69),
  dark=surface(0x181825,.62,.77), black=surface(0x090a11,.3,.97),
  ivory=surface(0xffebcd,.04,.53), oak=surface(0xac5429,.08,.52,1),
  walnut=surface(0x582218,.13,.55,1), copper=surface(0xe27941,.91,.82),
  amber=luminous(0xffbc5b,1.55), cream=luminous(0xffedae,1.6);

export function randomSource(seed=151){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// Tileable multi-octave noise. One channel holds pores, the other two
// contain the long fibres and ripple of quarter-sawn wood.
function grainTexture(){
  const size=1024, pixels=new Uint8Array(size*size*4), rand=randomSource();
  const field=Float32Array.from({length:size*size},()=>rand()-.5);
  const at=(x,y)=>field[(x&(size-1))+size*(y&(size-1))];
  function noise(x,y,n){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    const a=(i+n)%n,b=(j+n)%n,c=(a+1)%n,d=(b+1)%n;
    return (at(a,b)*(1-u)+at(c,b)*u)*(1-v)+(at(a,d)*(1-u)+at(c,d)*u)*v;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4, u=x/size,v=y/size;
    const bend=noise(u*5,v*5,5)+.16*noise(u*16,v*16,16);
    const f=2*Math.PI*(u*55+bend*5);
    const fibre=noise(u*256+bend*1.7,v*12,256);
    pixels[i]=128+110*at(x,y)+70*bend;
    pixels[i+1]=130+65*Math.sin(f)+27*Math.sin(2*f)+55*bend+30*fibre;
    pixels[i+2]=128+90*Math.sin(v*22*Math.PI+7*bend)+60*fibre;
    // Fine tool marks with a much slower variation along the cut.
    const brush=noise(u*16,v*512,512)+.44*noise(u*4,v*128,128);
    pixels[i+3]=128+104*brush+51*at(x,y);
  }
  const t=new T.DataTexture(pixels,size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.generateMipmaps=true;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;
  return t;
}

const vertexShader=`
attribute vec4 finish,fillet;
uniform float viewHeight;
attribute vec4 wave;
attribute float press;
varying vec3 P, N, C, local;
varying vec2 motif;
varying float bore;
varying vec4 F;
void main(){
  vec4 p=instanceMatrix*vec4(position,1.);
  // Snap a subdivision to the exact finger stop, even between two
  // rings of vertices. The two ends stay fixed at bridge and nut.
  float u=position.y+.5;
  if(press>0. && wave.x<1.){
    float nearest=clamp(round(wave.x*32.),1.,31.)/32.;
    float weight=min(u/nearest,(1.-u)/(1.-nearest));
    float along=(wave.x-nearest)*weight;
    p.xyz+=instanceMatrix[1].xyz*along-normalize(instanceMatrix[2].xyz)
      *length(instanceMatrix[1].xyz)*press*weight;
    u+=along;
  }
  // Model the speaking length only. A negative phase is the pick
  // drawing the string aside. After release the first three modes
  // superimpose and decay at different rates.
  if(wave.y!=0.){
    float s=min(1.,u/max(.01,wave.x));
    float k=clamp(wave.w,.01,.99);
    float tri=min(s/k,(1.-s)/(1.-k));
    float a=wave.z;
    float displacement=tri;
    if(a>=0.){
      float x=s*3.14159265;
      float excitation=k*3.14159265;
      displacement=(sin(x)*sin(excitation)*cos(a)
        +.25*sin(2.*x)*sin(2.*excitation)*cos(2.001*a)*exp(-.012*a)
        +.1111*sin(3.*x)*sin(3.*excitation)*cos(3.006*a)*exp(-.021*a))
        *(.20264/(k*(1.-k)));
      displacement=mix(tri,displacement,smoothstep(0.,.33,a));
    }
    p.xyz+=normalize(instanceMatrix[0].xyz)*wave.y*displacement;
  }
  mat3 m=mat3(instanceMatrix);
  vec3 size=max(vec3(.00001),vec3(length(m[0]),length(m[1]),length(m[2])));
  local=position*size;
  if(fillet.w>0.){
    float radius=min(.024,fillet.w*min(size.x,min(size.y,size.z)));
    local+=fillet.xyz*radius;
    p.xyz+=m*(fillet.xyz*radius/size);
    N=normalize(m*(normal/size));
  }else N=normalize(m*(normal/(size*size)));
  P=p.xyz; F=finish; C=instanceColor;
  motif=fract(vec2(.53,.819)*float(gl_InstanceID));
  // The inside of the flare sees progressively less of the room.
  // Evaluate in unscaled coordinates, from a trumpet up to the tuba.
  bore=0.;
  if(finish.z>12.5&&dot(normal.xz,position.xz)<0.){
    float radius=length(position.xz);
    float depth=max(.512-position.y,0.);
    bore=depth*depth/(depth*depth+radius*radius);
  }
  gl_Position=projectionMatrix*viewMatrix*p;
  // Negative finish codes mark piano wires. Pass the inverse projected
  // diameter in display pixels to the surface shader.
  if(finish.z<0.)F.z=-max(.0001,gl_Position.w)/(size.x*projectionMatrix[1][1]*viewHeight);
}`;

const fragmentShader=`
${film}
${lighting}
uniform sampler2D blockers,keyImage,legends;
uniform mat4 keyMatrix;
uniform float keySheen;
uniform float hdr;
varying vec3 P, N, C, local;
varying vec2 motif;
varying float bore;
varying vec4 F;
uniform sampler2D grain,mirror,veneer;
uniform mat4 mirrorMatrix;
uniform float reflecting,reflectionStrength;
uniform highp sampler2DShadow shadow;
uniform samplerCube room;
uniform mat4 lightMatrix;
uniform vec3 key;
uniform vec4 pools[4];
uniform vec4 show;
uniform float synth,probeReady;
float sat(float x){return clamp(x,0.,1.);}
// Search the light's depth image for blockers. An occluder sitting on
// a surface casts a sharp contact, while a raised bow casts a soft one.
float shade(vec3 n){
  vec3 uv=(lightMatrix*vec4(P+n*.008,1.)).xyz*.5+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.497 || dot(n,key)<0.)return 1.;
  uv.z-=.000115;
  if(reflecting>.5)return textureLod(shadow,uv,0.);
  vec3 nl=mat3(lightMatrix)*n;
  vec2 slope=clamp(nl.xy*vec2(-.188,-.16)/min(-.000001,nl.z),vec2(-.78),vec2(.78));
  vec2 dir=vec2(.7071,.7071);
  mat2 turn=mat2(-.73737,-.67549,.67549,-.73737);
  float closest=0.,weight=0.;
  for(int i=0;i<7;i++){
    dir=turn*dir;
    vec2 offset=dir*(.00027+.00051*float(i));
    float z=dot(textureLod(blockers,uv.xy+offset,0.).rg,vec2(1.,1./255.));
    float gap=uv.z+dot(offset,slope)-z;
    float w=smoothstep(.00025,.0019,gap);
    closest+=w*max(0.,gap);
    weight+=w;
  }
  float radius=.00034+min(.0055,.139*closest/max(1.,weight));
  float sun=0.;
  vec2 offset;
  #pragma unroll_loop_start
  for ( int i = 0; i < 13; i ++ ) {
    dir=turn*dir;
    offset=dir*radius*sqrt((float(UNROLLED_LOOP_INDEX)+.5)/13.);
    sun+=textureLod(shadow,uv+vec3(offset,dot(offset,slope)),0.);
  }
  #pragma unroll_loop_end
  return sun/13.;
}
float sq(float a){return a*a;}
// GGX with Smith masking. Area lights have a minimum angular width.
vec3 lightBRDF(vec3 n,vec3 v,vec3 l,vec3 albedo,vec3 f0,float a,float width){
  vec3 h=normalize(v+l);
  float nv=max(.001,dot(n,v)),nl=sat(dot(n,l)),nh=sat(dot(n,h));
  float a2=min(1.,a*a+width*width);
  float dist=a2/sq(1.-nh*nh*(1.-a2));
  float vis=.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  vec3 f=mix(f0,vec3(1.),pow(1.-sat(dot(v,h)),5.));
  return (albedo*(1.-f)+f*dist*vis)*nl;
}
// A finite box keeps nearby floorboards and side walls in the right
// part of a curved reflection as the camera moves between instruments.
vec3 parallax(vec3 r){
  vec3 bounds=vec3(11.3,6.44,10.4);
  vec3 origin=vec3(0.,6.36,.26);
  vec3 from=clamp(P-origin,-bounds+.01,bounds-.01);
  vec3 along=(bounds-sign(r)*from)/max(abs(r),vec3(.00001));
  float t=min(along.x,min(along.y,along.z));
  return normalize(P+max(0.,t)*r-vec3(0.,3.8,.28));
}
vec3 studio(vec3 r,float gloss,float rough){
  vec3 warm=mix(vec3(1.,.67,.35),vec3(1.,.036,.34),synth);
  vec3 cold=mix(vec3(.5,.71,1.),vec3(.02,.57,1.),synth);
  vec3 env=vec3(.026);
  if(probeReady>.5){
    // A polished key or wire can span many cube-map texels in a
    // single screen pixel, even with near-zero material roughness.
    float footprint=256.*max(length(dFdx(r)),length(dFdy(r)));
    float lod=max((1.-gloss)*7.2+1.02,log2(max(1.,footprint)));
    vec3 projected=parallax(r);
    vec3 roomColor=textureLod(room,projected,clamp(lod,1.69,8.)).rgb;
    vec3 reflected=roomColor*roomColor;
    env+=reflected/max(vec3(.099),1.-reflected);
  }
  vec3 lamps=vec3(0.);
  if(maps.x>.5){
    // Filter to the larger of the material lobe and the screen footprint.
    float cone=.34*sqrt(min(1.,length(fwidth(r))));
    vec3 radiance=reflectedLight(r,max(rough,cone));
    lamps=radiance*mix(.47,.826,synth);
    env*=.85;
  }
  // Suspended strip lights above the apron and vertical bounce cards
  // out in the auditorium. Blur their edges as roughness increases.
  float w=.014+.33*sq(1.-gloss)+min(.2,.22*length(fwidth(r)));
  float height=smoothstep(-.39-w,.06,r.y)*(1.-smoothstep(.47,.77+w,r.y));
  float front=smoothstep(.04,.58,r.z);
  float a=r.x-.08*r.y;
  float left=1.-smoothstep(.028,.052+w,abs(a+.7));
  float right=1.-smoothstep(.065,.085+w,abs(a-.51));
  float strip=1.-smoothstep(.01,.018+w,abs(r.y-.57-.2*r.x));
  env+=(warm*(left*3.+.29)+cold*right*1.91)*height*front;
  env+=warm*(.13+.92*strip)*(1.+front)*sat(r.y*1.8);
  return env+lamps;
}
void main(){
  if(reflecting>.5 && P.y<.002)discard;
  vec3 n=normalize(N),v=normalize(cameraPosition-P);
  if(!gl_FrontFacing)n=-n;
  float metal=F.x, gloss=F.y, tex=F.z, emit=F.w;
  vec3 base=C;
  float pattern=1.;
  if(tex<.5&&metal>.42){
    // Object-local hairline finish follows the moving metal. The mip
    // chain averages the grooves into a broader reflection at a distance.
    vec2 q=vec2(local.y+.41*local.z,local.x+.71*local.z);
    vec4 tool=texture2D(grain,q*vec2(1.61,2.74))-.5;
    gloss=clamp(gloss+.22*tool.a+.073*tool.b,.08,.98);
    base*=1.+.127*tool.a+.057*tool.g;
    n=normalize(n+.017*vec3(tool.a,tool.r,tool.g));
  }
  if(tex>.5 && tex<2.5){
    if(tex>1.5){
      // Stagger the joins and vary the cut on every board. Gradients
      // exclude the random offset so mip levels stay stable at seams.
      vec2 scale=vec2(4.28,.238);
      vec2 grid=P.zx*scale;
      float row=floor(grid.x);
      grid.y+=fract(row*.382+sin(row*3.)*.16);
      vec2 cell=floor(grid);
      vec2 seed=fract(vec2(.053,.231)+cell*vec2(.541,.639)+cell.yx*vec2(.769,.137));
      vec2 board=P.zx*vec2(.852,.195);
      vec4 cut=textureGrad(veneer,board+seed,dFdx(board),dFdy(board))-.5;
      vec2 gap=fract(grid)-.5;
      vec2 dist=(.5-abs(gap))/scale;
      vec2 pixel=max(fwidth(P.zx),vec2(.00001));
      vec2 seam=(1.-smoothstep(vec2(.0),pixel+.0035,dist))*.0035/(pixel+.0035);
      vec2 bevel=sign(gap)*seam;
      float joint=max(seam.x,seam.y);
      float tone=seed.x+seed.y-1.;
      base*=vec3(1.04,.988,.90)+tone*vec3(.12,.15,.117);
      base*=(1.+.33*cut.r+.09*cut.b+.174*cut.a)*(1.-.8*joint);
      gloss=clamp(gloss+.081*cut.a+.057*tone-.18*joint,.39,.85);
      n=normalize(n+vec3(.042*cut.b+.09*bevel.y,0.,.063*cut.a+.13*bevel.x));
    }else{
      vec2 uv=vec2(local.x+.22*local.z,local.y+.6*local.z);
      // Adjacent rosewood bars come from different cuts of the board.
      vec4 cut=texture2D(veneer,uv*vec2(1.15,.59)+motif)-.5;
      base*=1.+.36*cut.r+.16*cut.a+.116*cut.g+.19*cut.b+.079*(motif.x-.5);
      n=normalize(n+vec3(.045*cut.b,.023*cut.r,.031*cut.a));
      gloss=clamp(gloss+.086*cut.a+.046*cut.b,.05,.96);
    }
  }else if(tex>2.5){
    vec2 coord=vec2(local.x+.4*local.z,local.y+.5*local.z);
    vec3 g=texture2D(grain,coord).rgb-.5;
    if(tex>12.5){
      // Fine lines left by spinning the bell on a mandrel.
      float cut=length(local.xz)+local.y;
      float turn=sin(785.*cut)*(1.-smoothstep(.001,.004,fwidth(cut)));
      gloss+=.024*turn+.053*g.r;
      pattern=1.+.026*turn+.079*g.b;
      g*=.42;
    }else if(tex>11.5){
      // Occlusion in the flutes of the velvet backdrop.
      pattern=(.43+1.71*smoothstep(-.25,.27,local.z))*(1.+.26*g.r);
      g*=.37;
    }else if(tex>10.5){
      // The diagonal twill on the speaker fabric follows the cone.
      vec2 weave=vec2(local.x+local.z,local.x-local.z)*64.;
      float mask=1.-smoothstep(.21,.63,max(fwidth(weave.x),fwidth(weave.y)));
      vec2 yarn=cos(weave*6.2831853);
      float twill=mask*yarn.x*yarn.y;
      pattern=.97+.24*twill+.14*g.r;
      gloss+=.12*twill;
      n=normalize(n+vec3(.074*twill,-.055*twill,.033*g.r));
    }else if(tex>9.5){
      vec2 panel=vec2(.5+local.x/2.361,.5-local.z/.601);
      float ink=texture2D(legends,panel).a*smoothstep(.129,.133,local.y);
      base=mix(base,vec3(.79,.85,.98),ink);
      metal*=1.-ink;
      emit=ink*.39;
      g*=.13;
    }else if(tex>7.5){
      // Polished ebony. Slight variation in the thickness of the polish
      // softens the reflected key line without dulling the case.
      vec4 finish=texture2D(grain,local.xy+local.z*vec2(.23,.7))-.5;
      gloss+=.042*finish.a;
      g=finish.rgb*.113;
    }else if(tex>6.5){
      g=texture2D(grain,P.xz*.173).rgb-.5;
      pattern=1.+g.r*.097+g.b*.031;
      gloss-=.043*g.g;
      g*=.16;
    }else if(tex>5.5){
      float r=length(local.xz);
      float tool=sin(r*760.)*(1.-smoothstep(.001,.008,fwidth(r)));
      pattern=1.+tool*.05+g.r*.24;
      n=normalize(n+normalize(vec3(local.x,.001,local.z))*(tool*.038+g.g*.065));
    }else if(tex>4.5){
      // Fine woven heads and the fibres of felt and yarn.
      vec2 weave=local.xz*343.+local.y*vec2(157.,247.);
      vec2 attenuation=1.-smoothstep(vec2(.15),vec2(.56),fwidth(weave));
      vec2 threads=sin(6.2831853*weave)*attenuation;
      pattern=.97+g.r*.25+g.g*.082+g.b*.042+.026*(threads.x+threads.y);
    }else if(tex>3.5){
      // Bookmatched plates. The very fine longitudinal grain is under
      // the varnish. The figure changes brightness with the view angle.
      vec2 uv=vec2(abs(local.x),local.y);
      vec4 cut=texture2D(veneer,uv*vec2(1.93,.48)+C.gb)-.5;
      vec4 flame=texture2D(veneer,uv*vec2(.46,1.48)+C.rg)-.5;
      float fig=flame.g*(.105+.161*dot(v,n)-.069*v.y);
      float belly=smoothstep(.013,.071,local.z);
      float edge=1.-smoothstep(.015,.033,local.z);
      base*=mix(vec3(.65,.48,.41),vec3(1.22,1.46,1.11),belly);
      base+=vec3(.116,.06,.019)*edge;
      pattern=1.+.28*cut.r+.27*cut.b+fig+.145*g.r;
      base*=mix(vec3(1.,.99,.96),vec3(.83,.56,.48),smoothstep(.12,.34,uv.x)*.73);
      n=normalize(n+vec3(.037*cut.b,.023*flame.g,0.));
      gloss-=.086*cut.a+.043*flame.g;
      g*=.19;
    }else{
      pattern=1.+.22*g.r+.052*g.g;
      gloss+=.139*g.r;
    }
    n=normalize(n+vec3(g.r,g.b,g.g)*.035);
    base*=pattern;
  }
  if(maps.y>.5&&emit<.5&&(metal>.27||gloss>.46||tex==2.)){
    // Only polished finishes show handling marks. Project in the part's
    // own coordinates so they travel with the key, lever, or brass tube.
    vec2 surfaceUV=local.xy+vec2(.54,.83)*local.z;
    float size=metal>.42?1.64:.89;
    if(tex==2.||tex==7.)surfaceUV=P.xz*.52;
    if(tex==4.)surfaceUV=vec2(abs(local.x),local.y)*1.27;
    vec2 uv=surfaceUV*size+motif;
    vec3 mark=texture2D(polish,uv).rgb;
    float wear=clamp(mark.g-.244,-.21,.73);
    float depth=tex==9.?1.05:tex==4.?.69:tex==7.?.68:metal>.32?.84:.56;
    gloss=clamp(gloss-depth*wear*.456,.045,.99);
    base*=1.-.109*depth*wear;
    // Cotangent frame from the local projection and world derivatives.
    vec3 a=cross(dFdy(P),n),b=cross(n,dFdx(P));
    vec2 du=dFdx(uv),dv=dFdy(uv);
    vec3 t=a*du.x+b*dv.x,bt=a*du.y+b*dv.y;
    float scale=inversesqrt(max(.0000000000001,max(dot(t,t),dot(bt,bt))));
    n=normalize(n+(t*(mark.r-.5)+bt*(mark.b-.5))*scale*depth*.154);
  }
  float front=sat(dot(n,v));
  float fres=pow(1.-front,4.);
  float sh=shade(n);
  float sky=stageVisibility(P,n);
  vec3 refl=reflect(-v,n);
  vec3 fill=mix(vec3(.48,.68,1.),vec3(.14,.37,1.),synth);
  vec3 sun=mix(vec3(1.,.84,.62),vec3(.51,.78,1.),synth);
  vec3 rim=mix(vec3(1.,.51,.19),vec3(1.,.08,.4),synth);
  float z=1.-smoothstep(-4.,-.6,P.z);
  float focus=1.-.52*smoothstep(4.,11.,abs(P.x));
  float pool=exp(-.11*dot(P.xz-vec2(0.,3.),P.xz-vec2(0.,3.)))+
    .58*exp(-.26*dot(abs(P.xz)-vec2(5.,1.8),abs(P.xz)-vec2(5.,1.8)));
  float hot=exp(-abs(P.y-3.1)*.76)*z;
  float wing=exp(-.32*sq(abs(P.x)-6.9))*sat(.84+P.z*.31);
  vec3 dye=base*base;
  vec3 f0=mix(vec3(.04),dye,metal);
  vec3 diffuse=dye*(1.-metal);
  // Integrate narrow specular lobes over a pixel on curved metal,
  // where the reflected direction can jump across the entire room.
  vec3 dx=dFdx(n),dy=dFdy(n);
  float variance=min(.31,.22*(dot(dx,dx)+dot(dy,dy)));
  float rough=sqrt(sq(.071+.89*(1.-gloss))+variance);
  float a=rough*rough;
  // Lighting stays linear until the lens has integrated the highlights.
  vec3 rgb=diffuse*(fill*(.111+.091*n.y)+vec3(.055,.035,.029));
  float overhead=.29+.714*pool+.365*hot+.53*wing;
  float falloff=mix(overhead,.465,synth);
  rgb+=sun*lightBRDF(n,v,key,diffuse,f0,a,.103)*sh*(.91+.93*focus);
  vec3 edgeDir=normalize(vec3(.58,.45,-.71));
  rgb+=rim*lightBRDF(n,v,edgeDir,diffuse,f0,a,.113)*(.48+.85*z);
  rgb+=fill*lightBRDF(n,v,normalize(vec3(.82,.54,.5)),diffuse,f0,a,.28)*.39;
  vec3 env=studio(refl,clamp(gloss-sqrt(variance)*.94,0.,1.),rough);
  vec3 reflected=environmentBRDF(f0,rough,front);
  if(maps.x>.5){
    vec3 irradiance=decodeBand(panorama(n),6.);
    rgb+=diffuse*(irradiance*.326-vec3(.06,.044,.031));
  }
  rgb+=env*reflected*(.42+.58*sh)*(.63+.37*gloss);
  rgb+=vec3(.17,.49,.93)*sat(dot(n,vec3(-.71,.32,-.56)))*(.096+.17*z)*(.26+metal);
  if(tex>3.5&&tex<4.5){
    // Second lobe from the clear coat on the carved top.
    vec3 lacquer=vec3(.034);
    vec3 softbox=normalize(vec3(.21,.72,.81));
    rgb+=vec3(1.,.84,.65)*lightBRDF(n,v,softbox,vec3(0.),lacquer,.047,.113)*.92;
    rgb+=env*(.023+.18*fres);
  }
  // Occlude incoming light more in the half-shadow than in direct sun.
  // Emissive surfaces and their lens halos are left untouched.
  rgb*=falloff*mix(sky,1.,.37*sh*sat(dot(n,key)));
  if(tex>12.5){
    // Additional bounces off the gold inside preferentially absorb blue.
    rgb*=mix(vec3(1.),vec3(.038,.013,.005),bore);
  }else if(tex>11.5)rgb=rgb*.64+vec3(.011,.026,.035)*fres;
  if(synth<.5){
    // Reflected light from the sconces and the row of footlights.
    float zBay=mod(P.z+10.05,4.7)-2.35;
    vec3 delta=vec3(abs(P.x)-10.51,P.y-4.34,zBay);
    float lamp=.94/(1.+1.47*dot(delta,delta));
    float apron=length(P.xz+vec2(0.,4.))-11.62;
    lamp+=.65*exp(-6.*(sq(apron)+sq(P.y)));
    rgb+=vec3(1.,.51,.17)*lamp*(diffuse+.38*reflected+.009);
  }
  // Under the instrument risers only the footlights reach the timber.
  if(tex>1.5&&tex<2.5){
    float wash=.55+.19*pool+.27*wing;
    rgb*=wash*(.42+.54*sh);
    rgb*=vec3(.89,.97,1.04);
  }
  float floorLight=exp(-.46*abs(P.y));
  if(synth>.5){
    // The moving washes light metal, diffuse surfaces and the spray of
    // specular light around the two moving heads with the same cue.
    vec3 cold=vec3(.025,.58,1.),pink=vec3(1.,.018,.27);
    float sweep=sin(show.x+P.z*.34+P.y*.22)*5.;
    vec3 washes=cold*exp(-.21*sq(P.x-sweep-2.))
               +pink*exp(-.21*sq(P.x+sweep+2.));
    vec3 wash=washes*(.26+show.z*1.2+show.w*.87)*(.24+floorLight+.33*fres);
    wash+=mix(pink,cold,sat(.5+P.x*.25))*show.y*exp(-.056*dot(P,P))*(1.+1.61*fres);
    rgb+=wash*(.053+diffuse+reflected);
    for(int i=0;i<2;i++){
      float side=float(i)*2.-1.;
      vec3 delta=vec3(side*6.69,5.91,-6.9)-P;
      vec3 spill=mix(cold,pink,float(i))*(1.11+show.z*3.1+show.w*3.2);
      rgb+=spill*lightBRDF(n,v,normalize(delta),diffuse,f0,a,.16)/(1.+.035*dot(delta,delta));
    }
    rgb+=floorLight*(.007+.006*cos(P.x*4.))*mix(cold,pink,sat(.51+P.x*.14));
  }else{
    // Warm uplights grazing the pipe loft and a cooler overhead softbox.
    float lamp=sin(P.x*2.26+1.57);
    rgb+=vec3(1.,.46,.13)*hot*sq(.5-.5*lamp)*(.34*metal+.62*diffuse+.014);
    vec3 spot=vec3(.83,.91,1.)*lightBRDF(n,v,normalize(vec3(-.32,.65,-.68)),diffuse,f0,a,.145);
    rgb+=spot*(.21+.77*wing+.47*pool);
  }
  for(int i=0;i<4;i++){
    if(pools[i].w<=0.)continue;
    vec3 aim=pools[i].xyz;
    vec3 delta=P-aim;
    vec3 up=vec3(.28*aim.x,10.5,-3.8)-aim;
    float axial=dot(up,delta)/dot(up,up);
    vec3 radial=delta-axial*up;
    float width=max(.4,1.35-axial);
    float cone=1.-smoothstep(.12,2.25,dot(radial,radial)/(width*width));
    float light=pools[i].w*cone/(1.+.094*dot(delta,delta));
    vec3 tint=vec3(1.,.71,.35);
    if(synth>.5)tint=aim.x<0.?vec3(.14,.64,1.):vec3(1.,.14,.41);
    vec3 l=normalize(up-delta);
    float glint=pow(sat(dot(l,refl)),16.);
    vec3 direct=base*sat(dot(n,l))*.29+reflected*(.19+.91*glint);
    rgb+=tint*light*(.012+direct+.095*fres);
  }
  if((tex>6.5&&tex<7.5 || tex>1.5&&tex<2.5&&P.y<.01&&n.y>.7)&&reflectionStrength>0.){
    vec4 projected=mirrorMatrix*vec4(P,1.);
    vec2 uv=.5+.5*projected.xy/projected.w;
    float nearEdge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    float distanceBlur=min(1.9,length(cameraPosition-P)*.053);
    float blur=mix(2.05+distanceBlur,1.04+distanceBlur,synth);
    vec3 bounce=textureLod(mirror,uv+n.xz*mix(.27,.46,synth),blur).rgb;
    if(hdr<.5)bounce*=bounce;
    float sheen=mix(.085+.37*fres,.36+.43*fres,synth);
    rgb=mix(rgb,bounce,reflectionStrength*smoothstep(.0,.043,nearEdge)*sheen);
  }
  if(tex>7.5&&tex<8.5&&keySheen>0.&&local.z>.091){
    vec4 projected=keyMatrix*vec4(P,1.);
    vec2 uv=projected.xy/projected.w*.5+.5;
    vec3 keys=textureLod(keyImage,uv,0.).rgb;
    if(hdr<.5)keys*=keys;
    rgb+=keys*(.073+.33*fres)*keySheen;
  }
  // A wound or plain piano wire may be a fraction of a pixel. Blend
  // the mirror highlight into the average cylindrical reflection as
  // adjacent wires become unresolved, keeping the full response up close.
  if(tex<0.){
    vec3 average=C*C*vec3(.24,.18,.132);
    rgb=mix(rgb,average,.94*smoothstep(.12,1.18,-tex));
  }
  // Limit the energy of subpixel specular peaks before MSAA resolves
  // them into dark neighbours. Keep the hue of coloured reflections.
  float spec=max(rgb.r,max(rgb.g,rgb.b));
  if(spec>.82){
    float peak=spec-.82;
    rgb*=(.82+peak/(1.+peak*.71))/spec;
  }
  float current=max(emit,0.);
  rgb+=dye*(current*(1.+.43*current)/(1.+.104*current*current));
  if(emit<0.)rgb+=(-emit)*mix(vec3(1.,.34,.045),vec3(.07,.76,1.),synth);
  float dist=length(P-cameraPosition);
  vec3 fog=mix(vec3(.016,.023,.035),vec3(.012,.006,.063),synth);
  rgb=mix(rgb,fog,smoothstep(11.,47.,dist)*.44);
  if(probeReady<.5)rgb=sqrt(rgb/(1.+rgb));
  else if(hdr<.5)rgb=develop(rgb);
  gl_FragColor=vec4(rgb,1.);
}
`;

export function surfaces(electronic){
  const key=new T.Vector3(-.48,1,.54).normalize();
  const uniforms={sidelights:{value:null},polish:{value:null},visibility:{value:null},maps:{value:new T.Vector3()},
    legends:{value:electronic?panelPrint():null},keyImage:{value:null},keySheen:{value:0},keyMatrix:{value:new T.Matrix4()},
    blockers:{value:null},hdr:{value:0},viewHeight:{value:720},mirror:{value:null},mirrorMatrix:{value:new T.Matrix4()},
    reflecting:{value:0},reflectionStrength:{value:0},room:{value:null},probeReady:{value:0},synth:{value:+electronic},grain:{value:grainTexture()},veneer:{value:timber()},
    key:{value:key},shadow:{value:null},lightMatrix:{value:new T.Matrix4()},
    pools:{value:Array.from({length:4},()=>new T.Vector4(0,0,0,0))},
    show:{value:new T.Vector4(0,0,0,0)}};
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide});
  const mapSize=3072;
  const target=new T.WebGLRenderTarget(mapSize,mapSize);
  target.depthTexture=new T.DepthTexture(mapSize,mapSize);
  target.depthTexture.compareFunction=T.LessEqualCompare;
  target.depthTexture.minFilter=target.depthTexture.magFilter=T.LinearFilter;
  const room=new T.WebGLCubeRenderTarget(512,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const depth=new T.ShaderMaterial({vertexShader,
    fragmentShader:`void main(){
      float d=gl_FragCoord.z;
      float low=fract(d*255.);
      gl_FragColor=vec4(d-low/255.,low,0.,1.);
    }`,side:T.DoubleSide});
  for(const mat of [material,depth]){
    mat.defaultAttributeValues.wave=[0,0,0,0];
    mat.defaultAttributeValues.press=[0];
    mat.defaultAttributeValues.fillet=[0,0,0,0];
  }
  const cam=new T.OrthographicCamera(-13,13,12,-12,.1,60);
  cam.layers.set(0);
  const noBlocker=new T.Color(1,1,1);
  function shadowPass(renderer,scene){
    const background=scene.background;
    scene.background=noBlocker;
    scene.overrideMaterial=depth;
    renderer.setRenderTarget(target);
    renderer.render(scene,cam);
    renderer.setRenderTarget(null);
    scene.overrideMaterial=null;
    scene.background=background;
  }
  return {
    material,uniforms,shadowPass,
    // Capture reflected scenery once. The separate light-space pass
    // tracks the moving mechanisms during playback.
    bake(renderer,scene){
      cam.position.copy(key).multiplyScalar(29);cam.lookAt(0,0,0);cam.updateMatrixWorld();
      uniforms.lightMatrix.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
      shadowPass(renderer,scene);
      uniforms.shadow.value=target.depthTexture;
      uniforms.blockers.value=target.texture;
      if(renderer.isWebGLRenderer){
        const probe=new T.CubeCamera(.14,62,room);
        probe.layers.enable(2);
        probe.position.set(0,3.8,.28);
        probe.update(renderer,scene);
        uniforms.room.value=room.texture;
        uniforms.probeReady.value=1;
      }
    },
    dispose(){
      uniforms.visibility.value?.dispose();uniforms.sidelights.value?.dispose();uniforms.polish.value?.dispose();
      uniforms.legends.value?.dispose();uniforms.grain.value.dispose();uniforms.veneer.value.dispose();
      room.dispose();target.dispose();material.dispose();depth.dispose();
    }
  };
}

// Soft light pools, airborne glints, lens halos and contact occlusion.
// These are instanced quads, so the cost is independent of the number
// of separate light fixtures in each row.
export function veil(kind,hdr){
  return new T.ShaderMaterial({
    uniforms:{hdr},transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:kind==='shade'?T.NormalBlending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 xy;
      varying vec3 tint;
      uniform float hdr;
      void main(){
        xy=position.xy*2.;
        tint=instanceColor;
        ${kind==='shade'?'':`if(hdr>.5){
          float power=max(.0001,max(tint.r,max(tint.g,tint.b)));
          tint*=tint/power*(.106+.59*power);
        }`}
        vec4 p=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        ${kind==='halo' ? 'p.xy+=position.xy*length(instanceMatrix[0].xyz);'
          :'p=viewMatrix*instanceMatrix*vec4(position,1.);'}
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 xy;
      varying vec3 tint;
      void main(){
        float r=length(xy);
        ${kind==='beam'?`
          float a=1.-smoothstep(0.,.11+.84*(1.-xy.y)*.5,abs(xy.x));
          gl_FragColor=vec4(tint,a*a*(.45+.5*xy.y)*smoothstep(-1.,-.45,xy.y));`
          :kind==='shade'?`gl_FragColor=vec4(0.,0.,0.,tint.x*(1.-smoothstep(.1,1.,r)));`
          :`gl_FragColor=vec4(tint,pow(max(0.,1.-r),3.)*.77+.23*exp(-95.*r*r));`}
      }`
  });
}
