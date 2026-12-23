import {lighting} from './finishes.js';
import {panelPrint} from './panel.js';
// One instanced surface shader for both halls. Colours here and in the
// procedural reflection rig are specified in display space.
import * as T from '../vendor/three.module.min.js';
import {film} from './film.js';
import {timber} from './timber.js';

export const surface=(hex,metal=0,shine=.25,grain=0,light=0)=>({hex,metal,shine,grain,light});
export const luminous=(hex,light=1)=>surface(hex,0,0,0,light);
export const movingShadow=5,fixedShadow=6;
export const gold=surface(0xefaf50,.91,.87), brass=surface(0xb98a48,.9,.72),
  silver=surface(0xdbe4ed,.96,.89), bronze=surface(0x8a5c39,.85,.69),
  dark=surface(0x1a1a1c,.62,.77), black=surface(0x0b0b0d,.3,.97),
  ivory=surface(0xe3d1b7,.04,.72), oak=surface(0xa5653a,.05,.52,1),
  walnut=surface(0x57301f,.05,.58,1), copper=surface(0xc4825f,.93,.84),
  amber=luminous(0xffbc5b,1.55), cream=luminous(0xffedae,1.6);

export function randomSource(seed=151){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// Tileable multi-octave noise. One channel holds pores, the other two
// contain the long fibres and ripple of quarter-sawn wood.
function grainPixels(size){
  const pixels=new Uint8Array(size*size*4), rand=randomSource();
  const field=new Float32Array(size*size);
  for(let i=0;i<field.length;i++)field[i]=rand()-.5;
  const at=(x,y)=>field[(x&(size-1))+size*(y&(size-1))];
  function noise(x,y,n){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    const a=(i+n)%n,b=(j+n)%n,c=(a+1)%n,d=(b+1)%n;
    return (at(a,b)*(1-u)+at(c,b)*u)*(1-v)+(at(a,d)*(1-u)+at(c,d)*u)*v;
  }
  const ease=x=>{const i=Math.floor(x),f=x-i;return i+f*f*(3-2*f);};
  const soft=(x,y,n)=>noise(ease(x),ease(y),n);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4, u=x/size,v=y/size;
    const bend=noise(u*5,v*5,5)+.16*noise(u*16,v*16,16);
    const f=2*Math.PI*(u*55+bend*5);
    const fibre=noise(u*256+bend*1.7,v*12,256);
    // Clouds at five scales. White noise here would turn into hard specks
    // wherever a surface comes close enough to magnify a texel.
    pixels[i]=128+92*soft(u*5,v*5,5)+62*soft(u*13,v*13,13)+50*soft(u*41,v*41,41)
      +38*soft(u*127,v*127,127)+26*soft(u*337,v*337,337);
    pixels[i+1]=130+65*Math.sin(f)+27*Math.sin(2*f)+55*bend+30*fibre;
    pixels[i+2]=128+90*Math.sin(v*22*Math.PI+7*bend)+60*fibre;
    // Fine tool marks with a much slower variation along the cut.
    const brush=noise(u*16,v*512,512)+.44*noise(u*4,v*128,128);
    pixels[i+3]=128+104*brush+14*at(x,y);
  }
  return pixels;
}

// Both stages use the same pattern. Keep its bytes across mode changes,
// while letting each rig release its own GPU texture.
let grain;
function grainTexture(){
  const size=1024;
  grain??=grainPixels(size);
  const t=new T.DataTexture(grain,size,size);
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
varying float bore,crease;
varying vec4 F;
invariant gl_Position;
void main(){
  crease=0.;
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
  // A string thinner than a pixel would break into dots. Hold its width.
  if(wave.x>0.&&projectionMatrix[3][3]<.5){
    float texel=2.*(projectionMatrix*viewMatrix*p).w/(projectionMatrix[1][1]*viewHeight);
    float grow=clamp((finish.z<0.?.3:.42)*texel/max(.00001,length(instanceMatrix[0].xyz)),1.,7.)-1.;
    // Three widened wires to a note would close into a sheet. Where they
    // can no longer be told apart, the middle one stands for all of them.
    if(finish.z<-1.5)grow=(grow+1.)*smoothstep(1.3,2.7,.0087/texel)-1.;
    p.xyz+=(instanceMatrix[0].xyz*position.x+instanceMatrix[2].xyz*position.z)*grow;
  }
  mat3 m=mat3(instanceMatrix);
  vec3 size=max(vec3(.00001),vec3(length(m[0]),length(m[1]),length(m[2])));
  local=position*size;
  if(fillet.w>0.){
    float radius=min(.024,fillet.w*min(size.x,min(size.y,size.z)));
    // Square the edge off below a pixel. While its curve spans only a few,
    // widen the highlight there: one sample stands for the whole bend.
    float away=(projectionMatrix*viewMatrix*p).w;
    float span=.5*radius*projectionMatrix[1][1]*viewHeight/max(.01,away);
    radius*=smoothstep(.3,1.1,span);
    vec3 bent=abs(normal);
    float turn=fillet.w>.1?(1.-max(bent.x,max(bent.y,bent.z)))*3.4:2.*length(normal.xz)*bent.y;
    crease=clamp(turn*1.7,0.,1.)*clamp(2.6/max(.01,span)-.4,0.,1.);
    local+=fillet.xyz*radius;
    p.xyz+=m*(fillet.xyz*radius/size);
    N=normalize(m*(normal/size));
  }else N=normalize(m*(normal/(size*size)));
  // Timber is sawn along the grain, whichever way the part then lies.
  if(fillet.w>.1&&finish.z>.5&&finish.z<1.5){
    if(size.x>max(size.y,size.z))local=local.yxz;
    else if(size.z>size.y)local=local.xzy;
  }
  P=p.xyz; F=finish; C=instanceColor;
  motif=fract(vec2(.53,.819)*float(gl_InstanceID));
  // The inside of the flare sees progressively less of the room.
  // Evaluate in unscaled coordinates, from a trumpet up to the tuba.
  bore=0.;
  if(finish.z>12.5&&finish.z<13.5&&dot(normal.xz,position.xz)<0.){
    float radius=length(position.xz);
    float depth=max(.512-position.y,0.);
    bore=depth*depth/(depth*depth+radius*radius);
  }
  gl_Position=projectionMatrix*viewMatrix*p;
  // Negative finish codes mark piano wires. Pass the inverse projected
  // diameter in display pixels to the surface shader.
  if(finish.z<0.){
    F.z=-max(.0001,gl_Position.w)/(size.x*projectionMatrix[1][1]*viewHeight);
    // The surface shader needs the direction of the wire, not a position.
    local=normalize(instanceMatrix[1].xyz);
  }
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
varying float bore,crease;
varying vec4 F;
uniform sampler2D grain,mirror,veneer,woods;
uniform float photos;
uniform mat4 mirrorMatrix;
uniform float reflectionStrength;
#ifdef CAMERA_VIEW
const float reflecting=0.,probing=0.;
#else
uniform float reflecting,probing;
#endif
uniform highp sampler2DShadow shadow;
uniform samplerCube room;
uniform highp sampler2D nearby;
uniform vec4 stations[8],hollow;
uniform mat4 lightMatrix;
uniform vec3 key;
uniform vec4 tubes[11];
uniform vec3 tubeHue[11];
uniform vec4 show;
uniform float synth,probeReady,probeHdr;
uniform sampler2D lidImage;
uniform mat4 lidMatrix;
uniform vec4 lidPlane,clip;
uniform float lidShare;
uniform highp sampler2D memory;
uniform mat4 memoryMatrix;
uniform float recall,tick;
uniform vec2 wobble;
uniform float closer;
float sat(float x){return clamp(x,0.,1.);}
// Search the light's depth image for blockers. An occluder sitting on
// a surface casts a sharp contact, while a raised bow casts a soft one.
float shade(vec3 n){
  vec3 uv=(lightMatrix*vec4(P+n*.008,1.)).xyz*.5+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.497 || dot(n,key)<0.)return 1.;
  uv.z-=.000115;
  if(reflecting>.5)return textureLod(shadow,uv,0.);
  vec3 nl=mat3(lightMatrix)*n;
  // The map covers only what the lens can see (see aimShadow), so every
  // width below grows with the enlargement.
  vec2 slope=clamp(nl.xy*vec2(-.188,-.16)/(closer*min(-.000001,nl.z)),vec2(-.78),vec2(.78))/closer;
  // Paused frames nudge the whole filter. The taps stay constant, which
  // lets the compiler fold them.
  uv+=vec3(wobble,dot(wobble,slope))*closer;
  // Each pixel turns the pattern by its own angle, so a wide penumbra
  // breaks into fine grain that averages out instead of into bands.
  float spin=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 dir=vec2(cos(spin),sin(spin));
  mat2 turn=mat2(-.73737,-.67549,.67549,-.73737);
  float closest=0.,weight=0.;
  for(int i=0;i<7;i++){
    dir=turn*dir;
    vec2 offset=dir*(.00027+.00051*float(i))*closer;
    float z=dot(textureLod(blockers,uv.xy+offset,0.).rg,vec2(1.,1./255.));
    float gap=uv.z+dot(offset,slope)-z;
    float w=smoothstep(.00025,.0019,gap);
    closest+=w*max(0.,gap);
    weight+=w;
  }
  // Edges spread with height, yet a horn's shadow must still look like a
  // horn. Wider blurs lost that in blind comparisons.
  float radius=(.0003+min(.0009,.06*closest/max(1.,weight)))*closer;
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
// Photographed figure, as a share of the average tone of its board. Dark
// grain is also warmer than light grain, so blue falls away fastest.
vec3 figured(float wood,float depth){
  return pow(vec3(max(.08,2.*wood)),depth*vec3(.78,1.,1.32));
}
// A lamp in its cup throws a short pool onto whatever stands in front.
float spill(vec3 lamp,vec3 aim,vec3 n,float reach){
  vec3 d=lamp-P;
  float r2=dot(d,d),window=sq(sat(1.-r2/(reach*reach)));
  d*=inversesqrt(max(.0001,r2));
  return window*sat(.12+.88*dot(n,d))*sat(-dot(aim,d))/(.035+r2);
}
// Strength of one lamp along a step or the front of the stage. The bulb, its
// halo (see lampAge in hall.js) and the light it throws all share it.
float lampAge(float row,float i){
  float k=i+20.,h=fract(k*.7548777+k*k*.3819660+row*.5698403);
  return h<.2?.015:.07+1.49*h*h;
}
// Measured brass, gold and copper reflect far more green and blue than a
// display colour suggests. Keep the hue but lift the weaker channels.
vec3 metalTone(vec3 c){
  float m=max(.0004,max(c.r,max(c.g,c.b)));
  return pow(max(c/m,vec3(.001)),vec3(.6))*pow(m,.62);
}
vec3 timberTone(vec3 c,float keep){
  float l=dot(c,vec3(.34,.58,.08));
  return mix(vec3(l)*vec3(1.12,1.,.68),c,keep)*1.06;
}
// Shaped front light. The sides and the pipes fall away into the room.
// tools/bake-bounce.mjs uses the same window for the reflected light.
float softbox(vec3 p){
  float reach=length(vec2(p.x,(p.z-1.1)*1.15));
  return (.15+.85*(1.-smoothstep(5.,13.,reach)))*(1.-.7*smoothstep(3.6,9.,p.y));
}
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
  vec3 env=vec3(.004);
  if(probeReady>.5){
    // A polished key or wire can span many cube-map texels in a
    // single screen pixel, even with near-zero material roughness.
    float footprint=512.*max(length(dFdx(r)),length(dFdy(r)));
    // The projection onto the walls spreads neighbouring rays further.
    float lod=max((1.-gloss)*8.2+1.,log2(max(1.,footprint))+1.25);
    vec3 projected=parallax(r);
    vec3 roomColor=textureLod(room,projected,clamp(lod,1.2,9.)).rgb;
    if(probeHdr<.5){roomColor*=roomColor;roomColor/=max(vec3(.099),1.-roomColor);}
    env+=roomColor;
  }
  if(maps.x>.5){
    // Filter to the larger of the material lobe and the screen footprint.
    float cone=.34*sqrt(min(1.,length(fwidth(r))));
    env+=reflectedLight(r,max(rough,cone))*mix(.5,.62,synth);
  }else{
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
  }
  return env;
}
// Large polished shells have a picture of the room taken from their own
// middle. Unfold each one onto a square, with the floor at the centre.
vec4 around(int i,vec3 d,float lod){
  d/=abs(d.x)+abs(d.y)+abs(d.z);
  vec2 p=d.y<=0.?d.xz:(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.);
  float pad=.5*exp2(lod)/768.;
  return textureLod(nearby,(vec2(i%4,i/4)+clamp(p*.5+.5,pad,1.-pad))*vec2(.25,.5),lod);
}
// Its alpha channel holds distances, so a ray that starts at the surface
// can find where it lands and nearby boards stay straight.
vec3 closeRoom(int i,vec3 r,float lod){
  vec3 from=P-stations[i].xyz;
  float ground=r.y<-.01?-P.y/r.y:20.,t=min(8.,ground);
  for(int j=0;j<6;j++){
    vec3 q=from+r*t;
    // Distances from a soft mip. Sharp ones jump at every thin stand and
    // tear the picture beside it.
    float d=around(i,q,4.).a-2.;
    t=clamp(t+.8*((d<0.?20.:d)-length(q)),.03,ground);
  }
  // Nothing hides the floor for long. Blurred distances near it would
  // only fold its picture.
  if(ground<8.)t=ground;
  return around(i,from+r*t,lod).rgb;
}
// Follow a reflected ray through the previous frame. Its alpha channel
// holds the distance from the lens. Steps grow with the length of the ray,
// so contacts stay exact and a lid can still find the far side of the hall.
vec4 traced(vec3 n,vec3 v,vec3 r,float rough,float far){
  // Small distant parts cannot show a reflection, only noise from one.
  float strength=recall*(1.-smoothstep(.17,.3,rough))*(1.-smoothstep(far*.65,far,distance(P,cameraPosition)));
  if(strength<=0.||reflecting>.5)return vec4(0.);
  vec2 size=vec2(textureSize(memory,0));
  float noise=fract(52.982919*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+tick*.618034);
  vec3 from=P+n*.012+v*.006;
  vec4 a=memoryMatrix*vec4(from,1.),b=memoryMatrix*vec4(r,0.);
  float t=.022*(1.+.16*noise),last=0.;
  for(int i=0;i<18;i++){
    vec4 q=a+b*t;
    vec2 uv=q.xy/q.w*.5+.5;
    if(q.w<.07||any(greaterThan(abs(uv-.5),vec2(.5))))return vec4(0.);
    float gap=q.w-texelFetch(memory,ivec2(uv*size),0).a;
    if(gap>0.){
      if(gap<(t-last)*1.2*max(.35,abs(b.w))+.03){
        float lo=last,hi=t;
        for(int j=0;j<5;j++){
          float mid=(lo+hi)*.5;
          q=a+b*mid;uv=q.xy/q.w*.5+.5;
          if(q.w>texelFetch(memory,ivec2(uv*size),0).a)hi=mid;else lo=mid;
        }
        q=a+b*hi;uv=q.xy/q.w*.5+.5;
        gap=q.w-texelFetch(memory,ivec2(uv*size),0).a;
        if(gap<.09+.02*hi){
          vec2 edge=smoothstep(vec2(0.),vec2(.07),.5-abs(uv-.5));
          float spread=rough*rough*2.6*hi/max(.2,q.w)*size.y;
          vec3 c=textureLod(memory,uv,clamp(log2(max(1.,spread)),0.,6.)).rgb;
          return vec4(c,strength*edge.x*edge.y*(1.-smoothstep(6.,12.,hi)));
        }
      }
    }else last=t;
    t*=1.42;
  }
  return vec4(0.);
}
void main(){
#ifndef CAMERA_VIEW
  if(reflecting>.5 && dot(clip,vec4(P,1.))<0.)discard;
  if(probing>.5&&P.y>.02&&P.y<hollow.y+1.25*hollow.w&&distance(P.xz,hollow.xz)<hollow.w)discard;
#endif
  vec3 n=normalize(N),v=normalize(cameraPosition-P);
  if(!gl_FrontFacing)n=-n;
  vec3 groove=vec3(0.);
  float wet=1.,dull=0.;
  float metal=F.x, gloss=F.y, tex=F.z, emit=F.w;
  vec3 base=C;
  float pattern=1.;
  if(tex<.5&&metal>.42){
    // Object-local hairline finish follows the moving metal. The mip
    // chain averages the grooves into a broader reflection at a distance.
    vec2 q=vec2(local.y,local.x+.71*local.z);
    // Steel bars (code .1) are ground lengthwise, then polished.
    bool ground=tex>.05&&tex<.2;
    vec4 tool=texture2D(grain,ground?vec2(local.z*.31,local.x*5.7)+motif:q*vec2(1.61,2.74))-.5;
    // Buffing takes out nearly all of it on a bright finish.
    tool*=ground?.42:tex>.2?.03:mix(1.,.2,smoothstep(.45,.75,gloss));
    gloss=clamp(gloss+.22*tool.a+.073*tool.b,.08,.98);
    base*=1.+.127*tool.a+.057*tool.g;
    n=normalize(n+.017*vec3(tool.a,tool.r,tool.g));
    if(tex>.35){
      // A kettle is beaten to shape by hand. Every blow leaves a shallow
      // dish, about 54 to a course, each running softly into the next.
      vec3 dx=dFdx(local),dy=dFdy(local),a=cross(dFdy(P),n),b=cross(n,dFdx(P));
      vec2 at=vec2(atan(local.x,local.z)*8.5944,local.y*13.),near=vec2(0.);
      float total=0.;
      for(int i=0;i<9;i++){
        vec2 cell=floor(at)+vec2(i%3-1,i/3-1);
        float id=mod(cell.x,54.)+cell.y*55.;
        vec2 jitter=fract(sin(vec2(id,id+37.))*vec2(438.5453,267.913));
        vec2 d=at-cell-.2-.6*jitter;
        float w=exp(-3.4*dot(d,d));
        near+=d*w*(.5+jitter.x);total+=w;
      }
      vec3 along=a*(local.z*dx.x-local.x*dx.z)+b*(local.z*dy.x-local.x*dy.z),up=a*dx.y+b*dy.y;
      along/=max(.0000001,length(along));up/=max(.0000001,length(up));
      float fade=1.-smoothstep(.25,.8,30.*max(length(dx),length(dy)));
      n=normalize(n+(along*near.x+up*near.y)*.042/total*fade);
    }
  }
  if(tex>.5 && tex<2.5){
    if(tex>1.5){
      // Stagger the joins and vary the cut on every board. Gradients
      // exclude the random offset so mip levels stay stable at seams.
      vec2 scale=vec2(4.28,.238);
      // Boards on a step or round the lip are laid along its face.
      vec3 side=abs(N);
      vec2 lie=side.y>.6*length(N)?P.zx:vec2(P.y,side.x>side.z?P.z:P.x);
      vec2 grid=lie*scale;
      float row=floor(grid.x);
      grid.y+=fract(row*.382+sin(row*3.)*.16);
      vec2 cell=floor(grid);
      vec2 seed=fract(vec2(.053,.231)+cell*vec2(.541,.639)+cell.yx*vec2(.769,.137));
      // Feet and cases dull the lacquer where people work. Each board took
      // the wear differently, so it stops at the joints.
      float busy=smoothstep(-.08,.16,textureLod(grain,P.zx*.13+seed*.3,2.).r-.5);
      vec2 board=lie*vec2(1.7,.17);
      vec4 cut=textureGrad(veneer,board+seed,dFdx(board),dFdy(board))-.5;
      vec2 gap=fract(grid)-.5;
      vec2 dist=(.5-abs(gap))/scale;
      vec2 pixel=max(fwidth(lie),vec2(.00001));
      // Boards shrink unevenly. Some joints stay tight, others open up.
      float open=.0016+.0085*seed.y*seed.y*seed.y;
      vec2 seam=(1.-smoothstep(vec2(.0),pixel+open,dist))*open/(pixel+open);
      vec2 bevel=sign(gap)*seam;
      float joint=max(seam.x,seam.y);
      float tone=seed.x+seed.y-1.;
      // Now and then a board has been replaced or cut from darker heartwood,
      // and each took its own share of the lacquer.
      float odd=fract(seed.x*7.31+seed.y*3.17),heart=smoothstep(.86,.9,odd),fresh=1.-smoothstep(.06,.1,odd);
      // Years of shoes and wheels leave broad paths in the finish.
      float worn=texture2D(grain,P.xz*.047).r-.5;
      base*=vec3(1.03,.99,.93)+tone*vec3(.2,.23,.235)+worn*vec3(.22,.21,.18);
      base*=mix(vec3(1.),vec3(.85,.8,.755),heart)*mix(vec3(1.),vec3(1.08,1.06,1.02),fresh);
      gloss+=.5*(odd-.5)-.1*fresh;
      gloss-=.46*worn;
      // Wheels and stand feet drag grit along the usual ways across the
      // stage. Fine scratches dull the finish there and barely colour it.
      vec2 drag=vec2(P.x*.83+P.z*.56,P.z*.83-P.x*.56);
      float fine=texture2D(grain,drag*vec2(.12,2.6)).r-.5+.6*(texture2D(grain,drag.yx*vec2(.17,3.4)+.4).r-.5);
      float trodden=smoothstep(-.02,.16,worn);
      gloss-=.3*sat(fine*2.)*trodden;base*=1.+.16*sat(fine*1.6)*trodden;
      if(photos>.5){
        vec2 plank=lie*vec2(.62,.42);
        float oak=textureGrad(woods,plank+seed*7.,dFdx(plank),dFdy(plank)).r;
        base*=figured(oak,.25);gloss+=.12*(oak-.5);
        cut*=.3;
      }
      base*=(1.+.17*cut.r+.07*cut.b+.09*cut.a)*(1.-.82*joint)*mix(vec3(1.01),vec3(.94,.945,.955),busy);gloss-=.13*busy;
      if(synth<.5&&abs(P.x)<10.5){
        // Brooms never reach the foot of a riser, so dirt gathers there. The
        // nosing of each step is scuffed pale by everyone who climbs it.
        float face=P.y<.3?-.28:P.y<1.1?-2.62:-5.08,nose=P.y<.3?99.:P.y<1.1?-.27:P.y<1.8?-2.61:-5.07;
        float patchy=texture2D(grain,P.xz*vec2(.41,.63)+.2).r-.5;
        float dirt=exp(-7.*max(0.,P.z-face))*sat(.65+2.2*patchy),scuffed=exp(-9.*max(0.,nose-P.z))*sat(.35+2.6*patchy);
        base*=1.-vec3(.3,.32,.34)*dirt;gloss-=.2*dirt;
        base*=1.+vec3(.1,.11,.12)*scuffed;gloss-=.16*scuffed;
      }
      // Rubber soles and chair feet leave short dark streaks, most of them
      // where the finish is already worn.
      for(int i=0;i<2;i++){
        vec2 lot=P.xz*(1.5+.9*float(i))+float(i)*17.3,tile=floor(lot);
        vec4 pick=fract(sin(vec4(dot(tile,vec2(12.99,78.23)),dot(tile,vec2(39.35,11.14)),dot(tile,vec2(73.16,52.24)),dot(tile,vec2(27.17,61.7))))*vec4(4375.85,2371.3,9137.1,1571.9));
        vec2 off=fract(lot)-.35-.3*pick.xy,way=vec2(cos(pick.z*6.283),sin(pick.z*6.283));
        float run=dot(off,way),across=dot(off,vec2(-way.y,way.x))+run*run*(pick.x-.5)*1.6+.05*fine;
        float wide=.003+.009*pick.y*pick.y,soft=max(fwidth(lot.x),fwidth(lot.y));
        float streak=(1.-smoothstep(wide*.3,wide+soft,abs(across)))*wide/(wide+soft)
          *(1.-smoothstep(.02,.05+.22*pick.x*pick.x,abs(run)))*step(.74-1.6*worn,pick.w)*(.3+.9*sat(.5+3.*fine));
        base*=1.-.34*streak;gloss-=.12*streak;
      }
      gloss=clamp(gloss+.1*cut.a+.17*tone-.18*joint,.22,.93);
      // No two boards lie at quite the same angle, so a highlight breaks
      // at every joint.
      n=normalize(n+vec3(.042*cut.b+.09*bevel.y+.05*(seed.y-.5),0.,.063*cut.a+.13*bevel.x+.062*(seed.x-.5)));
    }else{
      vec2 uv=vec2(local.x+.83*local.z,local.y);
      vec3 along=fwidth(local);
      float sawn=1.-smoothstep(.015,.06,along.y/max(.0000001,along.x+along.z));
      // Veneered cabinets (code 1.05) carry their figure over the top too.
      if(tex>1.02&&tex<1.1){
        if(sawn>.5)uv=vec2(local.z,local.x);
        sawn=0.;
      }
      // Steamed hoops (code 1.3) are one strip bent round, so the grain
      // follows the circle and meets itself in a scarf joint at the foot.
      if(tex>1.25&&tex<1.35){
        float r=length(local.xy);
        uv=vec2(r+.83*local.z,atan(local.x,local.y)*.9);
        sawn=0.;
      }
      // Curved rails, bows and the harp's neck (code 1.4) lie along x.
      if(tex>1.35&&tex<1.45){uv=vec2(local.y+.83*local.z,local.x);sawn=0.;}
      // Adjacent rosewood bars come from different cuts of the board.
      vec4 cut=texture2D(veneer,uv*vec2(2.7,.31)+motif)-.5;
      // A second, much longer figure hides the repeat of the first.
      vec4 broad=texture2D(veneer,uv*vec2(.37,.083)+motif.yx)-.5;
      vec3 stain=vec3(1.);
      if(photos>.5){
        // Walnut or oak, whichever this piece happened to be cut from.
        vec4 seen=texture2D(woods,uv*(tex>1.1?vec2(3.1,1.1):vec2(1.2,.5))+motif*5.);
        float wood=motif.x>.5?seen.r:seen.g;
        stain=figured(wood,tex>1.1?.3:.58);gloss+=.12*(wood-.5);
        cut*=.3;broad*=.4;
      }
      float figure=1.+.24*cut.r+.12*cut.a+.05*cut.g+.13*cut.b+.13*broad.r+.08*broad.b+.16*(motif.x-.5);
      // Sawn ends show rings and drink more of the finish.
      float ring=length(local.xz+motif*.3-.4)*95.;
      figure=mix(figure,.66+.09*sin(ring)*(1.-smoothstep(.6,2.4,fwidth(ring)))+.2*cut.a,sawn);
      gloss-=.2*sawn;
      base*=figure*mix(stain,vec3(1.),sawn);
      n=normalize(n+vec3(.045*cut.b,.023*cut.r,.031*cut.a));
      gloss=clamp(gloss+.086*cut.a+.046*cut.b,.05,.96);
    }
  }else if(tex>2.5){
    vec2 coord=vec2(local.x+.4*local.z,local.y+.5*local.z);
    vec3 g=texture2D(grain,coord).rgb-.5;
    if(tex>13.5){
      g*=.1;
    }else if(tex>3.1&&tex<3.4){
      // Fine pebbled hide, polished a little on the crowns of the pads.
      vec2 hide=local.xy+local.zz*vec2(.7,.3);
      vec3 pebble=texture2D(grain,hide*5.3).rgb-.5,fold=texture2D(grain,hide*1.9+motif).gbr-.5;
      float near=1.-smoothstep(.002,.012,max(fwidth(hide.x),fwidth(hide.y)));
      pattern=1.+.16*pebble.r*near+.1*fold.r;
      gloss+=.1*pebble.r*near+.07*fold.g;
      // The hide creases where people sit, in short broken lines.
      vec2 bent=hide*vec2(3.1,1.2)+fold.rg*.5;
      float line=abs(texture2D(grain,bent*.55+motif.yx,1.).r-.5);
      float crease=(1.-smoothstep(.006,.03,line))*smoothstep(-.05,.15,fold.b+.08);
      pattern*=1.-.22*crease;gloss-=.12*crease;
      g=pebble*1.9*near+fold*(.55+1.2*crease);
    }else if(tex>3.42&&tex<3.5){
      // Honed limestone. Clouds and thin veins run through whole blocks, so
      // the pattern is taken from the room and carries across the flutes.
      vec2 bed=vec2(P.x*.8+P.z*.6,P.y);
      float cloud=texture2D(grain,bed*vec2(.19,.27)+3.1).r-.5;
      float fine=texture2D(grain,bed*vec2(1.3,1.1)+cloud*.4,1.5).r-.5;
      float vein=1.-smoothstep(.004,.03,abs(texture2D(grain,bed*vec2(.33,.21)+cloud*.3+.6).r-.5));
      // Lamp smoke has settled in long uneven
      // runs, heaviest near the ceiling, and hands have darkened the foot.
      float run=texture2D(grain,vec2(bed.x*.45,P.y*.035)+.37).r-.5;
      float soot=smoothstep(6.,13.,P.y+5.*run)*.2*step(abs(P.x),10.9)*step(P.y,12.9)+smoothstep(3.6,1.6,P.y+2.*cloud)*.1;
      // The big columns are stacked drums of unequal length, so the joints
      // of one never line up with those of the next.
      float ax=abs(P.x),shaft=step(5.5,ax)+step(9.,ax)+3.*step(0.,P.x);
      float course=P.y*(.36+.05*fract(shaft*.618))+fract(shaft*.381),at=.5-abs(fract(course)-.5);
      float width=fwidth(course),joint=(1.-smoothstep(0.,.004+width,at))*.004/(.004+width)*step(ax,10.9);
      float block=.07*(fract(floor(course)*.618+shaft*.27)-.5)*step(ax,10.9);
      pattern=(1.+.3*cloud+.07*fine-.06*vein+.07*run+block)*(1.-soot)*(1.-.5*joint);
      gloss+=.12*cloud-.1*vein;
      g=vec3(.1*fine,0.,0.);
    }else if(tex>12.5){
      // Fine lines left by spinning the bell on a mandrel.
      float cut=length(local.xz)+local.y;
      float turn=sin(785.*cut)*(1.-smoothstep(.001,.004,fwidth(cut)));
      gloss+=.024*turn+.053*g.r;
      pattern=1.+.026*turn+.05*g.r;
      // The other two channels carry the lines of timber.
      g=vec3(g.r*.12,0.,0.);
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
      g=vec3(0.);
    }else if(tex>6.5){
      // Rain has half dried on the deck. Shallow water stays in the hollows,
      // and the bare coating between is scuffed and holds a little dirt.
      wet=smoothstep(-.1,.07,texture2D(grain,P.xz*.034).r+.16*texture2D(grain,P.zx*.21).r+.05*(texture2D(grain,P.xz*.83).r-.5)-.58);
      g=texture2D(grain,P.xz*.173).rgb-.5;
      float scuff=texture2D(grain,P.xz*vec2(.9,.31)).r-.5;
      // The rim of a puddle has soaked in, so it is the darkest part of all.
      base=mix(base*1.2+.007+.035*scuff,base,wet)*(1.-1.8*wet*(1.-wet));
      // The coating wears along each deck plate, the way it was rolled and
      // is swept, and every plate has had a different life.
      float ray=atan(P.x,P.z)*9.5492966,plate=floor(ray);
      float tread=textureLod(grain,vec2(fract(ray)*.34,length(P.xz)*.055)+fract(plate*vec2(.618,.381)),1.5).r-.5;
      dull=smoothstep(-.14,.2,.5*scuff+.9*tread+.22*(fract(plate*.618)-.5));
      metal*=wet;gloss-=.3*(1.-wet);
      pattern=1.+g.r*.097+g.b*.031;
      gloss-=.043*g.g;
      g*=.16;
    }else if(tex>5.5){
      float r=length(local.xz);
      float tool=sin(r*760.)*(1.-smoothstep(.001,.008,fwidth(r)));
      // Broad bands where the lathe tool changed depth.
      float band=texture2D(grain,vec2(r*1.9,motif.x)).r+texture2D(grain,vec2(r*7.3,motif.y)).r-1.;
      // Coarser cuts still show once the finest have blurred together.
      float cuts=sin(r*210.+9.*band)*(1.-smoothstep(.004,.02,fwidth(r)));
      pattern=1.+tool*.05+cuts*.05+g.r*.06+band*.13;
      gloss+=.13*band;
      // The grooves run in circles, so light spreads out from the centre.
      vec3 outward=cross(dFdy(P),n)*dFdx(r)+cross(n,dFdx(P))*dFdy(r);
      groove=outward/max(.0000001,length(outward));
      n=normalize(n+normalize(vec3(local.x,.001,local.z))*(tool*.038+g.g*.012));
      g*=.2;
    }else if(tex>4.5){
      // Fine woven heads and the fibres of felt and yarn.
      vec2 weave=local.xz*343.+local.y*vec2(157.,247.);
      vec2 attenuation=1.-smoothstep(vec2(.15),vec2(.56),fwidth(weave));
      vec2 threads=sin(6.2831853*weave)*attenuation;
      if(gloss<.13){
        // Mallets are wound with loose wool, never a perfect ball.
        // Blend three flat projections, so the nap has no pole to gather at.
        vec3 side=pow(abs(local)+.0001,vec3(5.));
        side/=side.x+side.y+side.z;
        // Only the red channel has no direction. The others are striped.
        vec2 lay=side.x>.5?local.yz:side.y>.5?local.zx:local.xy;
        vec3 fluff=vec3(texture2D(grain,lay*1.9+motif).r,texture2D(grain,lay*1.9+motif.yx+.37).r,texture2D(grain,lay*1.9-motif+.71).r)-.5;
        // Felt is gathered towards the shaft, in tucks of uneven width that
        // fade out before they meet at the crown.
        float round=atan(local.x,local.y)+.5*fluff.r,from=length(local.xy)/max(.0001,length(local));
        float tuck=texture2D(grain,vec2(round*2.1,local.z*.9)+motif).g-.5;
        tuck*=smoothstep(.12,.6,from);
        n=normalize(n+.35*fluff+.9*tuck*normalize(vec3(-local.y,local.x,.0001)));
        base*=.98+.2*fluff.g+.42*tuck;
        // Loose fibres at the outline catch light from behind.
        base*=1.+.35*pow(1.-sat(dot(n,v)),3.);
      }
      // Calfskin is never one even colour across a whole head.
      vec3 hide=texture2D(grain,(local.xz+local.y*vec2(.3,1.))*.31+motif).rgb-.5;
      // Years of beaters leave grey smudges, and the hide its own stains.
      float smudge=smoothstep(.02,.24,hide.r)*step(.2,base.r);
      if(tex>5.1)smudge*=.15;
      base*=mix(vec3(1.),vec3(.8,.79,.8),smudge*.1);
      gloss-=.08*smudge;
      // Sticks land on the same two places for years and leave them grey.
      vec2 hits=vec2(abs(local.x+.12*motif.y-.06)-.09-.15*motif.x,local.y+local.z+.2*motif.y-.1)+hide.r*vec2(.3,-.2);
      base*=1.-vec3(.12,.135,.13)*exp(-dot(hits,hits)*(70.+110.*motif.x))*(.1+1.1*motif.y+1.2*sat(hide.r+.25))
        *(local.x>.0?.35+.65*motif.x:1.)*step(.2,base.r)*step(tex,5.1);
      if(tex>5.1){
        // Felt leaves a grey bloom on a kettledrum head where the mallets
        // land, wider along the rim than across it and never quite even.
        // The middle of the bloom is also rubbed smooth.
        float left=step(local.x,0.);
        // Heads are turned and replaced at different times, so on one the
        // marks sit askew, on another they are spread wide or barely begun.
        float turn=2.3*(motif.y-.5),fresh=smoothstep(.15,.6,motif.x);
        vec2 spot=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*local.xz;
        left=step(spot.x,0.);
        vec2 away=vec2(abs(spot.x)-.235-.16*(motif.x-.5)*(left-.5),spot.y+.33+.1*(motif.y-.5));
        // Felt rubs the skin smooth there. The skin barely changes colour, so
        // the wear shows mostly where the head catches a lamp.
        float worn=exp(-dot(away*vec2(.8,1.25),away*vec2(.8,1.25))*26.)*mix(.45+.55*motif.x,1.,left);
        gloss+=.2*worn;
        base*=1.-vec3(.055,.06,.065)*(.6+.4*fresh)*worn;
        // Single hard strokes leave short crisp marks, crowded near the spot
        // and rare elsewhere. Each one stays inside its own cell.
        for(int i=0;i<2;i++){
          vec2 at=spot*(i==0?31.:19.)+float(i)*7.3+motif*50.,cell=floor(at);
          vec4 pick=fract(sin(vec4(dot(cell,vec2(12.99,78.23)),dot(cell,vec2(39.35,11.14)),dot(cell,vec2(73.16,52.24)),dot(cell,vec2(27.17,61.7))))*437.58);
          vec2 q=at-cell-.5-.3*(pick.xy-.5);
          float a=6.2832*pick.z;
          q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
          q.y+=.9*(pick.y-.5)*q.x*q.x;
          float blur=fwidth(at.x)+fwidth(at.y);
          float mark=1.-smoothstep(.05,.09+.5*blur,length(q*vec2(.25+.5*pick.x,1.)));
          mark*=step(1.-.5*worn-.018,pick.w)*(.4+.6*pick.x)/(1.+6.*blur);
          base*=1.-vec3(.2,.205,.2)*mark;
          gloss-=.1*mark;
        }
        // The skin lies a little darker where hands steady the drum to tune.
        float grip=smoothstep(.36,.72,length(local.xz))*sat(.5+3.*hide.r);
        base*=1.-vec3(.05,.065,.09)*grip;
      }
      float cloud=texture2D(grain,local.zx*.83+motif.yx+hide.r*.12).r-.5;
      pattern=.98+(hide.r*.09+cloud*.06*step(.2,base.r))*(tex>5.1?.35:1.)+g.r*.1+.012*(threads.x+threads.y);
    }else if(tex>3.5){
      // Bookmatched plates. The very fine longitudinal grain is under
      // the varnish. The figure changes brightness with the view angle.
      // Ribs (code 4.2) are thin maple bent round the sides, flame upright.
      bool rib=tex>4.1;
      // Bodies are instanced per maker, so the count alone would give the
      // first of every maker the same wood. The varnish tells them apart.
      vec2 own=fract(motif+C.rg*vec2(17.3,41.9)+C.b*vec2(29.7,7.1)),hand=fract(own.yx*5.3+own*2.7);
      // Some plates are one wide piece, so their grain is not mirrored.
      float across=hand.x>.7?local.x+.31:abs(local.x);
      vec2 uv=rib?vec2(local.z,local.y+.8*abs(local.x)):vec2(across,local.y);
      // Slow-grown spruce is fine and even, fast-grown spruce is broad.
      vec4 cut=texture2D(veneer,uv*vec2(3.3+3.*hand.y,.21)+C.gb+own)-.5;
      vec4 flame=texture2D(veneer,uv*vec2(.46,1.48)+C.rg)-.5;
      // The front is straight-grained spruce. Only maple shows a figure.
      float maple=rib?1.6:1.-smoothstep(-.004,.012,local.z);
      float fig=maple*(.7+1.3*own.y)*flame.g*(.09+.15*dot(v,n)-.05*v.y);
      float belly=rib?0.:smoothstep(.013,.053,local.z);
      float edge=rib?0.:1.-smoothstep(.015,.027,local.z);
      base*=mix(vec3(.74,.62,.52),vec3(1.16,1.2,.88),belly);
      base+=vec3(.116,.06,.019)*edge;
      if(photos>.5){
        float spruce=texture2D(woods,uv*vec2(.66+.6*hand.y,.3)+own*5.).b;
        base*=mix(vec3(1.),figured(spruce,.95),belly);
        cut*=1.-.45*belly;
      }
      pattern=1.+.2*cut.r+.16*cut.b+fig+.12*g.r;
      base*=mix(vec3(1.,.99,.96),vec3(.83,.56,.48),smoothstep(.12,.34,rib?uv.x:abs(local.x))*(.12+.75*own.x*own.x));
      // Varnish wears through to the golden ground where a chin, a hand and
      // the bow have rubbed for years, more on some instruments than others.
      vec2 chin=local.xy-vec2(-.2,.2),palm=local.xy-vec2(.25,1.06),bow=local.xy-vec2(0.,.62);
      float rub=.17*exp(-14.*dot(chin,chin))+.2*exp(-22.*dot(palm,palm))+.13*exp(-16.*dot(bow,bow));
      float bare=texture2D(grain,local.xy*vec2(.55,.4)+own*3.).r-.5+.3*(texture2D(grain,local.xy*vec2(2.6,1.7)+own).r-.5);
      bare=smoothstep(.0,.36,bare+rub-.07*own.x)*(rib?.3:.15+.4*own.y);
      base=mix(base,base*vec3(1.2,1.27,1.)+vec3(.055,.034,.002),bare);
      gloss-=.13*bare;
      // Old varnish has sunk and darkened in drifts, most of all where
      // nobody wipes it, and players leave rosin in a pale drift under the bow.
      float sunk=smoothstep(-.06,.2,texture2D(grain,local.yx*vec2(.37,.61)+own*5.,1.).r-.5);
      base*=mix(vec3(1.),vec3(.74,.66,.6),sunk*(.25+.7*hand.x)*(1.-bare));
      if(!rib){
        vec2 bowed=(local.xy-vec2(0.,.68))*vec2(6.5,10.);
        float rosin=exp(-dot(bowed,bowed))*belly*sat(.55+2.2*(texture2D(grain,local.xy*vec2(1.9,3.1)+own).r-.5));
        rosin*=.1+.9*hand.y;
        base=mix(base,vec3(.6,.53,.43),.34*rosin);gloss-=.22*rosin;
      }
      // The varnish lies smooth above the figure. Only the grain shows in it.
      n=normalize(n+vec3(.012*cut.b,.0025*maple*flame.g,0.));
      gloss-=.086*cut.a+.043*maple*flame.g;
      g*=.19;
    }else{
      pattern=1.+.22*g.r+.052*g.g;
      gloss+=.139*g.r;
    }
    // Polished lacquer is flat. The grain below it must not bend what it
    // mirrors, only a trace of waviness from the final rubbing remains.
    n=normalize(n+vec3(g.r,g.b,g.g)*(tex>8.5&&tex<9.5?.0012:.035));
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
    float depth=tex==9.?.1:tex==4.?.5:tex==8.?.34:tex==7.?.95:tex==6.?.3:tex>.2&&tex<.5?.05:tex>12.5&&tex<13.5?.22:metal>.32?.8:.6;
    // Moulded keys are flat and hard. Hands leave a film, not dents.
    if(tex>=0.&&tex<.05&&metal<.1&&base.r>.6)depth=.16;
    gloss=clamp(gloss-depth*wear*.456,.045,.99);
    base*=1.-.109*depth*wear;
    // Cotangent frame from the local projection and world derivatives.
    vec3 a=cross(dFdy(P),n),b=cross(n,dFdx(P));
    vec2 du=dFdx(uv),dv=dFdy(uv);
    vec3 t=a*du.x+b*dv.x,bt=a*du.y+b*dv.y;
    float scale=inversesqrt(max(.0000000000001,max(dot(t,t),dot(bt,bt))));
    n=normalize(n+(t*(mark.r-.5)+bt*(mark.b-.5))*scale*depth*(tex>8.5&&tex<9.5?.012:tex>7.5&&tex<8.5||metal>.42?.045:.154));
  }
  // Nothing on a working stage is spotless. Old brass tarnishes in soft
  // patches, and dust settles wherever a surface faces the ceiling.
  // Only the first channel is free of the ripples of timber. A soft mip
  // keeps its broad clouds and drops the grit.
  float age=texture2D(grain,(P.xz+P.yy*vec2(.61,.37))*.43+motif,3.).r-.5;
  if(tex>.35&&tex<.5)age=age*.2-.1;
  // Cymbals and gongs darken evenly. Hands only leave a faint cloud.
  if(tex>5.5&&tex<6.5)age=age*.55-.03;
  // Ground steel is struck and wiped daily. Its bars stay an even grey.
  bool steel=tex>.05&&tex<.15;
  if(steel)age=age*.25-.08;
  // A pipe dulls from the foot up, with a few spots where the metal sweats.
  if(tex>.2&&tex<.3)age=.5*(texture2D(grain,vec2(motif.x,P.y*.13+motif.y),2.).r-.5)
    +.08*smoothstep(.16,.24,texture2D(grain,vec2(atan(local.x,local.z)*.09,local.y*.7)+motif).r-.5);
  float polished=gloss;
  float sky=stageVisibility(P,n);
  if(metal>.62&&emit<.2){
    float tarnish=smoothstep(-.1,.2,age+.1*(motif.y-.5));
    if(synth<.5&&tex>=0.&&(tex<.2||tex>5.5)){
      // The cloth never reaches the joints and corners, so brown gathers
      // there. Open surfaces are rubbed bright, apart from a few spots.
      float hidden=smoothstep(.3,.75,1.-sky+.5*age);
      vec2 at=local.xy*1.7+local.zx*vec2(.9,1.3)+motif*7.;
      float spot=.4*smoothstep(.08,.34,texture2D(grain,at,2.5).r-.5+.35*age);
      if(steel){spot*=.1;hidden*=.35;}
      base*=mix(vec3(1.04),vec3(.62,.5,.4),.75*hidden)*mix(vec3(1.),vec3(.84,.75,.67),spot);
      gloss-=.16*hidden+.17*spot;
    }
    if(steel)tarnish*=.15;
    base*=mix(vec3(1.05),vec3(.79,.71,.63),tarnish*(1.-.6*synth));
    gloss-=.09*tarnish;
  }
  // Fingers yellow and dull the ivory a little differently on every key.
  if(tex<.05&&tex>=0.&&metal<.1&&emit<.2&&base.r>.8&&base.g>.7)base*=mix(vec3(1.),vec3(.965,.93,.85),motif.x*.8+.5*sat(age+.2));
  float dust=0.;
  if(emit<.2&&reflecting<.5){
    dust=sat(n.y*1.4-.4)*(.012+.075*smoothstep(-.12,.4,age))*(1.-.45*synth);
    if(tex>1.5&&tex<2.5||tex>4.5&&tex<5.5)dust*=.3;
    if(tex>6.5&&tex<7.5)dust*=.5;
    if(tex>3.5&&tex<4.5)dust*=.4;
    // Someone wipes the piano down before every concert.
    if(tex>7.5&&tex<9.5||tex>3.1&&tex<3.4)dust*=.45;
  }
  // Buffed metal is far smoother than lacquer or wood of the same sheen.
  if(metal>.42)gloss=1.-(1.-gloss)*mix(1.,.5,smoothstep(.55,.8,gloss));
  // Multisampling extrapolates past the edge of a triangle, so clamp.
  gloss=mix(gloss,min(gloss,.46),sat(crease))-.5*dust;
  float front=sat(dot(n,v));
  float fres=pow(1.-front,4.);
  float sh=shade(n);
  vec3 refl=reflect(-v,n);
  if(tex>13.5)metal=0.;
  vec3 dye=base*base;
  // Squaring display colours exaggerates the red of stained timber.
  if(tex>.5&&tex<2.5||tex>3.5&&tex<4.5)dye=timberTone(dye,tex>3.5?.86:.63);
  vec3 f0=mix(vec3(.04),metalTone(dye),metal);
  vec3 diffuse=dye*(1.-metal)*(tex>13.5?.03:1.);
  diffuse=mix(diffuse,vec3(.3,.27,.235),dust);
  // Black lacquer shows every speck that has settled since it was wiped.
  if(tex>8.5&&tex<9.5){
    vec2 lie=(P.xz+P.yy*vec2(.7,.4))*4.7;
    float speck=smoothstep(.2,.32,texture2D(grain,lie).g-.5)*(.4+1.2*texture2D(grain,lie*.07).r);
    diffuse+=vec3(.021,.02,.019)*speck*sat(.25+n.y);
  }
  // Varnish soaks into the wood below it, so nearly all of the sheen comes
  // from the clear coat. A second one underneath would look like milk.
  if(tex>3.5&&tex<4.5)f0*=.35;
  f0*=1.-.7*dust;
  // Integrate narrow specular lobes over a pixel on curved metal,
  // where the reflected direction can jump across the entire room.
  vec3 dx=dFdx(n),dy=dFdy(n);
  float variance=min(.31,.22*(dot(dx,dx)+dot(dy,dy)));
  float rough=sqrt(sq(.045+.89*(1.-gloss))+variance);
  // A spun flare scatters what it reflects, more so down in the throat.
  if(tex>12.5&&tex<13.5)rough=max(rough,.1+.28*bore);
  // Copper is polished before every concert, so it mirrors the room. The
  // blows only make that picture waver.
  if(tex>.35&&tex<.5)rough=clamp(rough,.03,.055);
  bool lacquered=tex>7.5&&tex<9.5;
  if(lacquered)rough=sqrt(sq(.014+.5*(1.-gloss))+variance);
  float a=rough*rough;
  vec3 facet=n;
  if(dot(groove,groove)>.5){
    vec3 h=normalize(v+key);
    facet=normalize(n+groove*clamp(dot(h,groove)-dot(n,groove),-.17,.17));
  }
  // Lighting stays linear until the lens has integrated the highlights.
  // The central softbox is the only light with a live shadow. Everything
  // else, including light bounced off the floor, is in the baked volume.
  vec3 sun=mix(vec3(2.31,1.875,1.35),vec3(1.62,1.5,1.36),synth)*softbox(P);
  // The wet deck throws the front light away from the house, not at it.
  if(tex>6.5&&tex<7.5)sun*=mix(1.,.22,synth);
  vec3 rgb=sun*lightBRDF(facet,v,key,diffuse,f0,a,.103)*sh;
  vec3 lead,strength;
  vec3 ambient=bouncedLight(P+n*.16,n,lead,strength);
  float crevice=mix(1.,sky,.8);
  // The rig is aimed at the players. Light that reaches the walls, the
  // columns and the pipes above them has already bounced off the deck.
  float house=1.;
  if(synth<.5)house=.8*mix(1.,.42,max(smoothstep(2.6,7.5,P.y),smoothstep(9.,13.,length(P.xz-vec2(0.,1.)))));
  ambient*=house;strength*=house;
  // Pale boards under a strong key throw warm light back up, strongest on
  // undersides close to the floor or to the riser an instrument stands on.
  if(synth<.5){
    float tread=P.z>-.28?0.:P.z>-2.62?.65:P.z>-5.08?1.44:2.21;
    float lift=exp(-.55*max(0.,P.y-tread))*(1.-smoothstep(9.,11.8,length(P.xz-vec2(0.,1.))));
    ambient+=vec3(.5,.31,.15)*sat(.5-.5*n.y)*lift;
  }
  rgb+=diffuse*ambient*crevice;
  // The strongest baked direction still produces a broad highlight.
  if(dot(lead,lead)>0.)rgb+=strength*crevice*lightBRDF(n,v,lead,vec3(0.),f0,a,.3);
  vec3 env=studio(refl,clamp(gloss-sqrt(variance)*.94,0.,1.),rough);
  vec3 reflected=environmentBRDF(f0,rough,front);
  // Every groove of a cymbal is a tiny half cylinder. A lamp shows on all of
  // those that lie across its path at once, so it draws a bright wedge from
  // the bell out to the rim, which turns as the plate swings.
  if(dot(groove,groove)>.5&&synth<.5&&metal>.6){
    vec3 around=normalize(cross(n,groove));
    vec3 lamp[3];lamp[0]=key;lamp[1]=normalize(vec3(-.55,.8,.35));lamp[2]=dot(lead,lead)>0.?normalize(lead):key;
    vec3 power[3];power[0]=sun*sh*.8;power[1]=vec3(1.,.74,.46)*1.5*house;power[2]=strength*crevice*.7;
    for(int i=0;i<3;i++){
      vec3 h=normalize(v+lamp[i]);
      float across=dot(h,around),out1=dot(h,groove);
      float wedge=exp(-sq(across/.085))+.35*exp(-sq(across/.24));
      rgb+=power[i]*f0*wedge*exp(-sq(out1/.95))*sat(dot(n,lamp[i])*3.);
    }
    env*=.5;
  }
  float open=reflectedShare(P+n*.16,refl)*mix(1.,sky,.55+.45*rough);
  int station=-1;
  if((tex>.35&&tex<.5||tex>8.5&&tex<9.5)&&probing<.5)for(int i=0;i<8;i++)
    if(distance(P,stations[i].xyz)<stations[i].w)station=i;
  float smear=log2(max(1.,330.*max(length(dFdx(refl)),length(dFdy(refl)))));
  if(station>=0){
    env=closeRoom(station,refl,clamp(max(smear+.3,log2(1.+rough*rough*420.)),tex>8.?1.1:0.,6.));
    open=mix(open,1.,.75);
  }
  env*=open;
  // Old varnish is amber all the way through. What it mirrors in the shade
  // comes back warm, or a dark violin turns purple under a cool balance.
  if(tex>3.5&&tex<4.5)env*=vec3(1.,.84,.6);
  // Ranked organ pipes stand a finger apart. Rays leaving sideways only
  // meet the next pipe, which leaves dark flanks around one bright line.
  if(tex>.2&&tex<.3)env*=.1+1.25*(1.-smoothstep(.3,.93,abs(refl.x)/max(.001,length(refl.xz))));
  // Amber varnish takes the blue out of whatever it mirrors.
  if(tex>3.5&&tex<4.5)env*=mix(vec3(1.,.8,.52),vec3(1.),synth);
  bool mirrored=(tex>6.5&&tex<7.5||tex>1.5&&tex<2.5&&P.y<.01&&n.y>.7)&&reflectionStrength>0.;
  // The deck already mirrors the live stage. Do not add the still probe.
  if(mirrored)env*=1.-synth;
  bool ebony=lacquered;
  // The piano lid is flat and polished, so it has its own mirror image.
  bool onLid=lidShare>.5&&tex>8.5&&tex<9.5&&abs(dot(lidPlane,vec4(P,1.)))<.02&&dot(normalize(N),lidPlane.xyz)*(gl_FrontFacing?1.:-1.)>.9;
  if(onLid){
    vec4 q=lidMatrix*vec4(P,1.);
    vec2 seat=q.xy/q.w*.5+.5+(n-normalize(N)).xz*.04;
    // Rubbed lacquer is never optically flat. Straight lines waver in it.
    seat+=.011*vec2(texture2D(grain,P.xz*.047,1.).r-.5,texture2D(grain,P.zx*.053+.37,1.).r-.5);
    float lod=max(0.,2.6*(1.-gloss)-.1);
    // Polish and fingerprints leave a thin haze that veils part of the
    // picture, more in some places than in others.
    float haze=.04+.2*smoothstep(-.02,.24,texture2D(grain,(P.xz+P.yy)*.31,2.).r-.5);
    env=.8*mix(textureLod(lidImage,seat,lod).rgb,textureLod(lidImage,seat,lod+4.).rgb,haze);
  }
  // On a tight curve neighbouring rays land far apart and break into
  // hatching. The blurred room is closer to the truth there.
  float bend=length(fwidth(N))/max(.000001,length(fwidth(P)));
  float level=1.-smoothstep(.35,1.3,bend);
  // The risers carry the same lacquer as the deck, but have no mirror pass of
  // their own. They pick their reflections out of the last picture instead.
  if(synth<.5&&tex>1.5&&tex<2.5&&!mirrored&&n.y>.7&&P.y>.1&&front<.75){
    vec4 seen=traced(normalize(n+vec3(0.,1.5,0.)),v,reflect(-v,normalize(n+vec3(0.,1.5,0.))),.15,14.);
    env=mix(env,seen.rgb,seen.a*sat(-.12+1.5*gloss));
  }
  if((station<0||ebony)&&!onLid&&!mirrored&&level>0.&&(tex<3.5||tex>4.5)&&(ebony||polished>.8&&(synth>.5||metal>.42))){
    vec4 seen=traced(n,v,refl,rough,tex>7.5&&tex<8.5?22.:8.);
    // Hand-spun bells ripple too much to give back a crisp picture.
    env=mix(env,seen.rgb,seen.a*level*(tex>12.5&&tex<13.5?.55:1.));
  }
  // Black lacquer gives back a twentieth of what it faces, so the bright
  // deck stays dark in the legs. The dim room above needs some help.
  if(tex>8.5&&tex<9.5&&!onLid)env*=mix(.5,1.25,smoothstep(-.3,.25,refl.y));
  else if(!mirrored&&!onLid)env*=mix(1.,house,.6);
  rgb+=env*reflected;
  if(tex>3.5&&tex<4.5){
    // Second lobe from the clear coat on the carved top.
    vec3 lacquer=vec3(.052);
    rgb+=sun*lightBRDF(n,v,key,vec3(0.),lacquer,.03,.103)*sh;
    // A rounded edge narrower than a pixel would otherwise shine all round.
    vec3 seen=env*vec3(1.06,.96,.72),skin=normalize(mix(n,N/length(N)*sign(dot(n,N)),.6));
    // The coat itself is as smooth as glass, whatever the wood beneath does,
    // so the room's lamps draw thin bright lines along the arching.
    vec3 off=reflect(-v,skin);
    if(synth<.5)seen=mix(seen,studio(off,.96,.05)*reflectedShare(P,off),.75*sat(4.*(gloss-.5)));
    if(level>0.&&synth<.5){
      vec4 near=traced(skin,v,reflect(-v,skin),.05,9.);
      seen=mix(seen,near.rgb,near.a*level);
    }
    if(synth<.5){
      // A dim, even reflection over the whole plate would lie on the wood
      // like milk. Only lamps and bright brass should show in the coat.
      float glint=dot(seen,vec3(.3,.5,.2));
      seen*=mix(vec3(1.,.8,.52),vec3(1.),sat(glint*.25))*glint/(glint+1.4);
    }
    rgb+=seen*(.045+.42*fres*level);
  }
  if(tex>13.5){
    // Cast glass. Look through the bar into the room, bent by the
    // surface, and lose more light along the longer path at its edges.
    vec3 inside=refract(-v,n,.66);
    vec3 through=studio(inside,gloss,rough)*reflectedShare(P,inside);
    rgb+=through*mix(vec3(1.),dye*1.7,.45+.4*fres)*(1.-fres)*.3;
  }else if(tex>12.5){
    // Additional bounces off the gold inside preferentially absorb blue.
    rgb*=mix(vec3(1.),vec3(.038,.013,.005),bore);
  }
  if(synth<.5&&P.y<2.6&&emit<.3){
    // Riser lamps sit .84 apart, footlights .063 radians apart. The two
    // nearest risers are enough, because each pool ends where the next
    // begins. Footlights reach further, so four of them overlap.
    float lamps=0.,row=P.z>-.6?0.:P.z>-2.94?1.:2.;
    vec2 edge=row<.5?vec2(.35,-.2):row<1.5?vec2(1.14,-2.54):vec2(1.91,-5.);
    float u=(P.x-.42)/.84,first=floor(u);
    // The domes stand proud of the riser, so they also graze the panel
    // round them and the lip of the step above.
    if(abs(P.x)<10.8&&abs(P.z-edge.y+.05)<.14)for(int i=0;i<2;i++){
      float at=first+float(i);
      vec2 away=P.xy-vec2(at*.84+.42,edge.x);
      lamps+=11.*exp(-dot(away,away)*42.)*smoothstep(.05,.11,length(away))*lampAge(row,at);
    }
    if(abs(P.x)<10.8&&P.z>edge.y)for(int i=0;i<2;i++)
      lamps+=spill(vec3((first+float(i))*.84+.42,edge),vec3(0.,-.25,.97),n,.84)*lampAge(row,first+float(i));
    vec2 arc=vec2(P.x,P.z+4.);
    float far=length(arc);
    if(far>9.6&&far<11.82&&arc.y>5.){
      float turn=atan(arc.x,arc.y)/.063,start=floor(turn);
      for(int i=-1;i<3;i++){
        float at=(start+float(i))*.063;
        lamps+=spill(vec3(11.62*sin(at),.17,11.62*cos(at)-4.),vec3(-sin(at),-.1,-cos(at)),n,1.45)*3.4*lampAge(7.,start+float(i));
      }
    }
    rgb+=vec3(1.,.55,.2)*lamps*.31*(diffuse+.25*reflected);
  }
  if(synth<.5&&abs(P.x)>9.3&&P.y>2.9&&emit<.3){
    // The wall lamps throw most of their light up the wall behind them.
    float u=(P.z+7.7)/4.7-.5,first=floor(u);
    vec3 warm=vec3(0.);
    for(int i=0;i<2;i++){
      float k=clamp(first+float(i)+.5,.0,3.);
      vec3 d=vec3(sign(P.x)*9.9,5.1,-7.7+4.7*floor(k+.5))-P;
      float r2=dot(d,d);d*=inversesqrt(r2);
      warm+=vec3(1.,.63,.34)*(.85+.3*fract(k*.618+.2*step(0.,P.x)))*sat(.12+.88*dot(n,d))/(1.6+r2);
    }
    rgb+=warm*(diffuse+.2*reflected)*crevice*3.4*smoothstep(3.,5.4,P.y);
  }
  if(synth<.5&&P.y>2.7&&P.z<-5.2&&emit<.3){
    // Small floods hidden behind the organ graze the curtain, the columns
    // and the beam above them. No two are quite the same strength.
    float u=P.x/2.6-.5,first=floor(u);
    vec3 wash=vec3(0.);
    for(int i=0;i<3;i++){
      float k=first+float(i)-.5;
      vec3 d=vec3((k+.5)*2.6,2.75,-7.7)-P;
      float r2=dot(d,d);d*=inversesqrt(r2);
      float beam=smoothstep(.45,.97,-dot(d,normalize(vec3(0.,1.,-.16))));
      wash+=mix(vec3(1.,.6,.29),vec3(1.,.7,.42),fract(k*.618))*(.75+.5*fract(k*.377+.2))
        *beam*sat(.1+.9*dot(n,d))/(1.2+r2);
    }
    rgb+=wash*(diffuse+.12*reflected)*crevice*8.;
  }
  float floorLight=exp(-.46*abs(P.y));
  if(synth>.5){
    // The moving washes light metal, diffuse surfaces and the spray of
    // specular light around the two moving heads with the same cue.
    vec3 cold=vec3(.025,.58,1.),pink=vec3(1.,.018,.27);
    float sweep=sin(show.x+P.z*.34+P.y*.22)*5.;
    vec3 washes=cold*exp(-.21*sq(P.x-sweep-2.))
               +pink*exp(-.21*sq(P.x+sweep+2.));
    vec3 wash=washes*(.17+show.z*1.2+show.w*.87)*(.24+floorLight+.33*fres);
    wash+=mix(pink,cold,sat(.5+P.x*.25))*show.y*exp(-.056*dot(P,P))*(1.+1.61*fres);
    rgb+=wash*(.01+diffuse+reflected);
    for(int i=0;i<2;i++){
      float side=float(i)*2.-1.;
      vec3 delta=vec3(side*6.69,5.91,-6.9)-P;
      vec3 spill=mix(cold,pink,float(i))*(1.11+show.z*3.1+show.w*3.2);
      rgb+=spill*lightBRDF(n,v,normalize(delta),diffuse,f0,a,.16)/(1.+.035*dot(delta,delta));
    }
    rgb+=floorLight*(.03*reflected+.04*diffuse)*mix(cold,pink,sat(.51+P.x*.14));
    // The neon ring round each pedestal lights whatever stands beside it.
    // The lid of the pedestal keeps that light off its own top.
    if(emit<.2)for(int i=0;i<11;i++){
      vec4 q=tubes[i];
      vec2 out2=P.xz-q.xz;
      float l=length(out2),gap=l-q.w;
      if(q.w<=0.||gap>1.7||gap<-.09||abs(P.y-q.y)>1.7)continue;
      vec3 d=vec3(-out2/max(l,.001)*gap,q.y-P.y).xzy;
      float r=length(d),window=sq(sat(1.-r/1.7))*smoothstep(-.09,.03,gap);
      rgb+=tubeHue[i]*window*sat(.06+.94*dot(n,d)/max(r,.001))*(diffuse+.3*reflected)*.42/(.11+r);
    }
    // The city lights the back of the set. From the house it shows as a
    // thin warm or violet edge on anything that stands in front of it.
    vec3 city=mix(vec3(.42,.24,1.),vec3(1.,.56,.27),smoothstep(-4.,5.,P.x));
    rgb+=city*sat(.2-n.z)*(.3*diffuse+reflected*(.1+1.3*fres))*sky*smoothstep(0.,2.5,P.y);
  }
  if(mirrored){
    vec4 projected=mirrorMatrix*vec4(P,1.);
    vec2 uv=.5+.5*projected.xy/projected.w;
    float nearEdge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    float distanceBlur=min(1.9,length(cameraPosition-P)*.053);
    // Seen from above, satin varnish shows a wide soft patch. Only towards
    // grazing angles does the picture gather itself.
    float blur=mix(1.+.75*distanceBlur+1.5*front*front+2.2*sat(.72-gloss),.3+.9*distanceBlur+(1.5+1.5*dull)*(1.-wet)+.5*dull*wet,synth);
    vec3 bounce=vec3(0.);
    vec2 bump=uv+n.xz*mix(.055,.036,synth);
    if(synth>.5&&wet>.98&&dull<.1)bounce=textureLod(mirror,bump,blur).rgb;
    else{
      // Satin varnish spreads a lamp into a soft patch, longest towards
      // the viewer. Overlapping taps hide the texels of the small mips.
      vec2 spread=exp2(blur)/vec2(textureSize(mirror,0));
      for(int i=0;i<6;i++){
        float s=(float(i)-2.5)*.8;
        bounce+=textureLod(mirror,bump+spread*vec2(i%2==0?.6:-.6,s*1.25),blur).rgb*exp(-.32*s*s);
      }
      bounce/=3.72;
    }
    if(hdr<.5)bounce*=bounce;
    float sheen=mix((.055+.82*fres)*sat(-.12+1.5*gloss),.36+.43*fres,synth)*mix(1.,mix(.42,1.05,wet),synth);
    rgb=mix(rgb,bounce,reflectionStrength*smoothstep(.0,.043,nearEdge)*sheen);
  }
  if(tex>7.5&&tex<8.5&&keySheen>0.&&local.z>.091){
    vec4 projected=keyMatrix*vec4(P,1.);
    vec2 uv=projected.xy/projected.w*.5+.5;
    vec3 keys=textureLod(keyImage,uv,0.).rgb;
    if(hdr<.5)keys*=keys;
    rgb+=keys*(.073+.33*fres)*keySheen;
  }
  // Years of dusting leave hairline scratches in black lacquer. Each one
  // only lights up where it lies square to the lamp, so together they ring
  // the highlight and vanish everywhere else.
  if(tex>8.5&&tex<9.5){
    vec3 h=normalize(v+key),q=abs(n);
    vec3 off=h-n*dot(h,n);
    bool top=q.y>max(q.x,q.z),side=q.x>q.z;
    vec2 at=top?P.xz:side?P.zy:P.xy,lean=top?off.xz:side?off.zy:off.xy;
    float lobe=exp(-dot(off,off)*5.),hair=0.;
    for(int i=0;i<5;i++){
      // Cloths go round and round, so a hair bends and never runs far.
      float turn=.35+.66*float(i);
      vec2 run=vec2(cos(turn),sin(turn)),flow=at+.05*sin(at.yx*(5.+float(i))+float(i)*2.);
      float line=texture2D(grain,vec2(dot(flow,vec2(-run.y,run.x))*15.,dot(flow,run)*1.3)+float(i)*.317).r;
      float square=dot(lean,run);
      hair+=smoothstep(.64,.82,line)*exp(-square*square*30.);
    }
    rgb+=sun*sh*hair*lobe*.013*sat(dot(n,key)*4.);
  }
  // A wound or plain piano wire may be a fraction of a pixel. Blend
  // the mirror highlight into the average cylindrical reflection as
  // adjacent wires become unresolved, keeping the full response up close.
  if(tex<0.){
    // A bank of round wires scatters light in a cone about their length.
    // It shows as a streak across the strings where they mirror a lamp,
    // dark steel elsewhere, and no two wires are equally bright.
    vec3 h=normalize(v+key),up=normalize(v+normalize(vec3(-.25,.8,-.55)));
    float a1=dot(local,h),a2=dot(local,up);
    float streak=exp(-a1*a1*38.),broad=exp(-a2*a2*9.);
    vec3 average=C*C*(vec3(.055,.043,.034)+sun*sh*(.05+1.15*streak)+vec3(.14,.11,.078)*broad)*(.45+1.1*motif.x);
    rgb=mix(rgb,average,.94*smoothstep(.12,1.18,-tex));
  }
  // Limit the energy of subpixel specular peaks before MSAA resolves
  // them into dark neighbours. Keep the hue of coloured reflections.
  float spec=max(rgb.r,max(rgb.g,rgb.b));
  if(spec>1.4){
    float peak=spec-1.4;
    rgb*=(1.4+peak/(1.+peak*.2))/spec;
  }
  // Opal glass is brightest where the lamp behind it is closest. No two
  // tubes are the same age, and the gas glows unevenly along each.
  if(emit>.3){
    // Tubes of different ages and gases never match. A few new ones lead,
    // and most of the others sit well below them.
    emit*=mix(1.,.42+1.2*motif.y*motif.y,synth);
    float gas=texture2D(grain,vec2(local.y+local.x+local.z,motif.y)*vec2(.21,1.)).r-.5;
    emit*=.8+.4*motif.x+mix(.4,1.1,synth)*gas;
    // The glow crowds towards the electrodes and thins out in between, so
    // even a closed ring is never equally bright all the way round.
    float crowd=texture2D(grain,P.xy*.19+P.zz*vec2(.23,.11)+motif,2.).r-.5;
    emit*=mix(1.,clamp(.86+3.1*crowd,.3,1.7),synth);
    // Some letters of every neon sign are on their way out.
    if(synth>.5&&motif.x>.86)emit*=.45;
    if(synth<.5){
      // No two bulbs are the same age. Old ones burn dimmer and redder.
      float worn=motif.y*motif.y;
      vec2 arc=vec2(P.x,P.z+4.);
      float row=P.z>-.6?0.:P.z>-2.94?1.:2.,at=(P.x-.42)/.84,level=-1.;
      if(P.y<.2&&length(arc)>11.4)level=lampAge(7.,floor(atan(arc.x,arc.y)/.063+.5));
      else if(P.y<2.1&&abs(P.x)<10.8&&P.z<-.1&&abs(fract(at+.5)-.5)<.08)level=lampAge(row,floor(at+.5));
      if(level>=0.){worn=sat(1.1-level);emit*=level/(1.2-.86*worn);}
      emit*=1.2-.86*worn;dye*=mix(vec3(1.),vec3(1.,.8,.56),worn);
      // Now and then one is about to fail, or a newer one glows whiter.
      if(level<0.)emit*=mix(1.,.3,step(.88,motif.x));
      dye*=mix(vec3(1.),vec3(1.,1.12,1.3),step(motif.x,.14));
      // Each long tube holds a row of bulbs. Their light warms and dims
      // on its way through the glass at the sides.
      float bulb=(fract(local.y/.24+.5)-.5)*.24;
      float core=exp(-bulb*bulb*340.);
      emit*=mix(.07,1.,pow(front,2.6))*(.17+.3*exp(-bulb*bulb*90.)+1.15*core*pow(front,5.));
      dye*=mix(vec3(1.,.76,.47),vec3(1.),core);
      dye*=mix(vec3(1.,.5,.17),vec3(1.),pow(front,3.));
      // The light a lamp throws on its surroundings must not land on its own
      // glass as well, or the bulbs and the shaded sides drown in white.
      if(level<0.){rgb*=vec3(.62,.5,.36);emit*=1.7;}
      // The footlights are low domes over a bare lamp: white in the middle,
      // amber where the glass turns away.
      // The step lamps sit behind thick pressed glass. The filament burns a
      // small hot spot through the middle, and the rim stays deep amber.
      if(level>=0.&&P.y>.2){
        // Every filament has sagged its own way, so the spot sits off centre.
        vec2 sag=fract(vec2(at+.5-fract(at+.5))*vec2(.618,.371)+row*vec2(.23,.57))-.5;
        float hot=pow(sat(dot(n,normalize(v+vec3(.75*sag,0.)))),11.);
        emit*=.26+2.6*hot;dye*=mix(vec3(1.,.44,.12),vec3(1.,.95,.84),hot);
        dye*=mix(vec3(1.,.66,.36),vec3(1.),smoothstep(.05,.8,level));
        // Broken ones were replaced with whatever was in the drawer: clear or
        // frosted, plain or pressed in rays, and some bulbs burn whiter.
        vec2 lens=vec2(at+.5-fract(at+.5),row),pick=fract(sin(vec2(dot(lens,vec2(12.99,78.2)),dot(lens,vec2(39.3,11.1))))*437.5);
        float round1=atan(n.y,n.x),flat1=length(n.xy);
        if(pick.x<.36)emit*=1.+.55*sin(round1*12.)*smoothstep(.12,.5,flat1);
        else if(pick.x<.6)emit*=.72+.5*smoothstep(.55,.2,abs(flat1-.45));
        dye*=mix(vec3(1.),vec3(1.,1.32,1.85),step(.76,pick.y));
        dye*=mix(vec3(1.),vec3(1.,.72,.5),step(pick.y,.2));
      }
      if(level>=0.&&P.y<.2){emit*=.9+2.6*pow(front,4.);dye*=mix(vec3(1.,.62,.3),vec3(1.,.93,.8),pow(front,6.));}
    }
  }
  float current=max(emit,0.)*mix(.42+.72*front,.4+1.5*front*front*front,synth);
  rgb+=dye*(current*(1.+.43*current)/(1.+.104*current*current))*mix(1.,3.6,synth);
  // The middle of a neon tube overexposes. Only its rim keeps the colour.
  // The eye sees green best and film clips it last, so a pink gas
  // needs more of the white core before it burns out like the blue ones.
  if(emit>.3)rgb+=synth*current*(.62+.5*dye)*2.8*pow(front,4.)*(1.+2.6*sat(1.-1.4*dye.g)*smoothstep(.55,.9,dye.r));
  if(emit<0.)rgb+=(-emit)*mix(vec3(1.,.34,.045),vec3(.07,.76,1.),synth);
  float dist=length(P-cameraPosition);
  vec3 fog=mix(vec3(.014,.017,.022),vec3(.006,.005,.026),synth);
  rgb=mix(rgb,fog,smoothstep(11.,47.,dist)*.44);
  if(probeReady<.5){if(probeHdr<.5)rgb=sqrt(rgb/(1.+rgb));}
  else if(hdr<.5)rgb=develop(rgb);
  gl_FragColor=vec4(rgb,probing>.5?dist+2.:1.);
}
`;

export function surfaces(electronic){
  const key=new T.Vector3(-.48,1,.54).normalize();
  const uniforms={nearby:{value:null},stations:{value:Array.from({length:8},()=>new T.Vector4(0,0,0,0))},hollow:{value:new T.Vector4()},probing:{value:0},sidelights:{value:null},polish:{value:null},visibility:{value:null},maps:{value:new T.Vector3()},
    legends:{value:electronic?panelPrint():null},keyImage:{value:null},keySheen:{value:0},keyMatrix:{value:new T.Matrix4()},
    blockers:{value:null},hdr:{value:0},viewHeight:{value:720},mirror:{value:null},mirrorMatrix:{value:new T.Matrix4()},
    reflecting:{value:0},clip:{value:new T.Vector4(0,1,0,-.002)},lidImage:{value:null},lidMatrix:{value:new T.Matrix4()},lidPlane:{value:new T.Vector4()},lidShare:{value:0},reflectionStrength:{value:0},room:{value:null},probeReady:{value:0},probeHdr:{value:0},bounce:{value:null},memory:{value:null},memoryMatrix:{value:new T.Matrix4()},recall:{value:0},tick:{value:0},wobble:{value:new T.Vector2()},bounced:{value:0},synth:{value:+electronic},grain:{value:grainTexture()},veneer:{value:timber()},woods:{value:null},photos:{value:0},
    key:{value:key},shadow:{value:null},lightMatrix:{value:new T.Matrix4()},closer:{value:1},
    tubes:{value:Array.from({length:11},()=>new T.Vector4(0,0,0,0))},tubeHue:{value:Array.from({length:11},()=>new T.Vector3())},
    show:{value:new T.Vector4(0,0,0,0)}};
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide});
  // The iPad camera draws opaque surfaces in one pass. Compile out
  // mirror and probe cutouts so hidden fragments can be rejected early.
  const cameraMaterial=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
    defines:{CAMERA_VIEW:1},side:T.DoubleSide});
  let mapSize=3072;
  // The blocker search uses only the high and low bytes of distance.
  const target=new T.WebGLRenderTarget(mapSize,mapSize,{format:T.RGFormat});
  target.depthTexture=new T.DepthTexture(mapSize,mapSize);
  target.depthTexture.compareFunction=T.LessEqualCompare;
  target.depthTexture.minFilter=target.depthTexture.magFilter=T.LinearFilter;
  let room=null,album=null;
  const depth=new T.ShaderMaterial({vertexShader,
    fragmentShader:`void main(){
      float d=gl_FragCoord.z;
      float low=fract(d*255.);
      gl_FragColor=vec4(d-low/255.,low,0.,1.);
    }`,side:T.DoubleSide});
  const cam=new T.OrthographicCamera(-13,13,12,-12,.1,60);
  cam.layers.set(0);
  const noBlocker=new T.Color(1,1,1);
  // Depth alone. The surface shader then runs once for each visible
  // sample, however many instruments stand behind one another.
  const lay=new T.ShaderMaterial({uniforms:{viewHeight:uniforms.viewHeight},vertexShader,
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}',side:T.DoubleSide,colorWrite:false});
  for(const mat of [material,cameraMaterial,depth,lay]){
    mat.defaultAttributeValues.wave=[0,0,0,0];
    mat.defaultAttributeValues.press=[0];
    mat.defaultAttributeValues.fillet=[0,0,0,0];
  }
  // The key light is parallel, so its map needs to cover only what the lens
  // can see, with whatever stands between that and the lamp included for
  // free. A close shot then gets several times the detail at no extra cost.
  const stage=new T.Box3(new T.Vector3(-12.3,-.1,-10.6),new T.Vector3(12.3,12.6,8.7));
  const eye=new T.Vector3(),aim=new T.Vector3(),spot=new T.Vector3(),low=new T.Vector2(),high=new T.Vector2();
  let half=13;
  function reach(from,way,far,note){
    // Where a ray enters and leaves the stage.
    let near=0,end=far;
    for(const k of ['x','y','z']){
      const w=Math.abs(way[k])<1e-6?1e-6:way[k],a=(stage.min[k]-from[k])/w,b=(stage.max[k]-from[k])/w;
      near=Math.max(near,Math.min(a,b));end=Math.min(end,Math.max(a,b));
    }
    if(end<=near)return null;
    note(spot.copy(way).multiplyScalar(near).add(from));
    return note(spot.copy(way).multiplyScalar(end).add(from));
  }
  function aimShadow(camera){
    let x=0,y=0,size=13;
    if(camera){
      camera.updateMatrixWorld();
      low.set(1e9,1e9);high.set(-1e9,-1e9);
      const note=q=>{
        const floor=q.y;
        q.applyMatrix4(cam.matrixWorldInverse);
        low.min(q);high.max(q);
        return floor;
      };
      const landed=new T.Vector3();
      for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){
        eye.setFromMatrixPosition(camera.matrixWorld);
        aim.set(i/3-1,j/3-1,.5).unproject(camera).sub(eye).normalize();
        const floor=reach(eye,aim,60,note);
        // The deck is a mirror. Follow what it shows a little way up.
        if(floor!==null&&floor<0&&aim.y<0){
          landed.copy(aim).multiplyScalar(-eye.y/aim.y).add(eye);
          aim.y*=-1;reach(landed,aim,5,note);
        }
      }
      if(low.x<high.x){
        const need=Math.min(13,1.03*Math.max((high.x-low.x)/2,(high.y-low.y)/2*13/12)+.1);
        // Hold the size through small moves and change it in steps, or the
        // edges of every shadow would crawl while the camera drifts.
        if(need>half||need<.68*half)half=13*2**(-Math.floor(4*Math.log2(13/Math.max(2.7,need)))/4);
        size=half;
        if(size<12.99){
          const grid=2*size/mapSize;
          x=Math.round((low.x+high.x)/2/grid)*grid;y=Math.round((low.y+high.y)/2/grid)*grid;
        }
      }
    }
    cam.left=x-size;cam.right=x+size;cam.bottom=y-size*12/13;cam.top=y+size*12/13;
    cam.updateProjectionMatrix();
    uniforms.closer.value=13/size;
    uniforms.lightMatrix.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  }
  const shadowView=new T.Matrix4();
  let fixed,read,draw;
  // Across a wide pan the lamp sees exactly the same full-stage grid.
  // Copy both the packed blockers and the depth buffer so moving pieces
  // can still pass behind fixed ones, with the same hardware depth test.
  function wideShadow(renderer,scene){
    const gl=renderer.getContext();
    if(!fixed){
      fixed=new T.WebGLRenderTarget(mapSize,mapSize,{format:T.RGFormat,
        depthTexture:new T.DepthTexture(mapSize,mapSize)});
      renderer.setRenderTarget(fixed);
      // If the extra map won't fit, keep the full live shadow pass.
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
        renderer.setRenderTarget(target);
        fixed.dispose();
        fixed=null;
        renderer.render(scene,cam);
        return;
      }
      read=gl.getParameter(gl.FRAMEBUFFER_BINDING);
      cam.layers.set(fixedShadow);
      renderer.render(scene,cam);
      renderer.setRenderTarget(target);
      draw=gl.getParameter(gl.FRAMEBUFFER_BINDING);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);
    try{
      gl.blitFramebuffer(0,0,mapSize,mapSize,0,0,mapSize,mapSize,
        gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    }finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,draw);}
    cam.layers.set(movingShadow);
    scene.background=null;
    renderer.autoClear=false;
    renderer.render(scene,cam);
  }
  function shadowPass(renderer,scene,camera,refining=false,size=3072){
    if(size!==mapSize){
      // The cached wide shadow and its framebuffer bindings belong to
      // the old grid. Rebuild both before the next depth blit.
      fixed?.dispose();
      fixed=read=draw=undefined;
      mapSize=size;
      target.setSize(size,size);
      refining=false;
    }
    aimShadow(camera);
    // Paused samples jitter the eye, but usually land on the same
    // light-space grid. The pose stays fixed during refinement.
    if(refining&&shadowView.equals(uniforms.lightMatrix.value))return;
    shadowView.copy(uniforms.lightMatrix.value);
    const background=scene.background,clear=renderer.autoClear;
    scene.background=noBlocker;
    scene.overrideMaterial=depth;
    renderer.setRenderTarget(target);
    try{
      // The club has few fixed meshes. Only the orchestra benefits from
      // retaining a second map. Close views need their own finer grid.
      if(!electronic&&fixed!==null&&camera&&uniforms.closer.value===1&&renderer.isWebGLRenderer){
        wideShadow(renderer,scene);
      }else renderer.render(scene,cam);
    }finally{
      cam.layers.set(0);
      renderer.autoClear=clear;
      renderer.setRenderTarget(null);
      scene.overrideMaterial=null;
      scene.background=background;
    }
  }
  return {
    material,cameraMaterial,uniforms,shadowPass,depthMaterial:lay,
    // Capture reflected scenery once. The separate light-space pass
    // tracks the moving mechanisms during playback.
    bake(renderer,scene){
      cam.position.copy(key).multiplyScalar(29);cam.lookAt(0,0,0);cam.updateMatrixWorld();
      shadowPass(renderer,scene);
      uniforms.shadow.value=target.depthTexture;
      uniforms.blockers.value=target.texture;
    },
    // Rebuild a temporary capture once the baked light arrives, so that
    // polished metal and the surfaces it reflects agree on the room.
    capture(renderer,scene,shells=[]){
      if(!renderer.isWebGLRenderer)return;
      const hdr=!!renderer.getContext().getExtension('EXT_color_buffer_float');
      if(room)shadowPass(renderer,scene);
      room??=new T.WebGLCubeRenderTarget(1024,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
        generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      uniforms.probeHdr.value=+hdr;
      // The second pass sees the first reflections in the metalwork.
      const probe=new T.CubeCamera(.14,62,room);
      probe.layers.enable(2);
      probe.position.set(0,3.8,.28);
      uniforms.room.value=null;
      uniforms.probeReady.value=0;
      probe.update(renderer,scene);
      uniforms.room.value=room.texture;
      uniforms.probeReady.value=1;
      if(hdr&&shells.length)this.surround(renderer,scene,shells.slice(0,8));
    },
    // Photograph the room from inside each large shell, with the shell
    // itself out of the way, and keep all the pictures in one texture.
    surround(renderer,scene,shells){
      const size=768,u=uniforms;
      const view=new T.WebGLCubeRenderTarget(size,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      album??=new T.WebGLRenderTarget(size*4,size*2,{type:T.HalfFloatType,depthBuffer:false,
        generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      const unfold=new T.ShaderMaterial({uniforms:{view:{value:view.texture},cell:{value:new T.Vector2()}},depthTest:false,depthWrite:false,
        vertexShader:`uniform vec2 cell;varying vec2 at;
          void main(){at=position.xy*2.;gl_Position=vec4((cell+uv)*vec2(.5,1.)-1.,0.,1.);}`,
        fragmentShader:`uniform samplerCube view;varying vec2 at;
          void main(){
            float up=abs(at.x)+abs(at.y)-1.;
            vec2 p=up<=0.?at:(1.-abs(at.yx))*vec2(at.x>=0.?1.:-1.,at.y>=0.?1.:-1.);
            gl_FragColor=textureLod(view,vec3(p.x,up,p.y),0.);
          }`});
      const page=new T.Mesh(new T.PlaneGeometry(1,1),unfold),sheet=new T.Scene();
      page.frustumCulled=false;sheet.add(page);
      const probe=new T.CubeCamera(.05,62,view);
      probe.layers.enable(2);
      const keep=['reflectionStrength','lidShare','recall','hdr'].map(k=>[k,u[k].value]);
      const clear=renderer.autoClear;
      u.reflectionStrength.value=u.lidShare.value=u.recall.value=0;
      u.nearby.value=null;u.hdr.value=u.probing.value=1;
      try{
        shells.forEach(({node,height,radius},i)=>{
          const spot=u.stations.value[i];
          node.updateWorldMatrix(true,false);
          probe.position.set(0,height,0).applyMatrix4(node.matrixWorld);
          spot.set(probe.position.x,probe.position.y,probe.position.z,radius*1.25);
          u.hollow.value.copy(spot).setW(radius*1.2);
          probe.update(renderer,scene);
          unfold.uniforms.cell.value.set(i%4,i>>2);
          renderer.autoClear=false;
          renderer.setRenderTarget(album);
          renderer.render(sheet,cam);
          renderer.autoClear=clear;
        });
        renderer.setRenderTarget(null);
      }finally{
        for(const [k,v] of keep)u[k].value=v;
        u.probing.value=0;renderer.autoClear=clear;
        page.geometry.dispose();unfold.dispose();view.dispose();
      }
      u.nearby.value=album.texture;
    },
    dispose(){
      uniforms.visibility.value?.dispose();uniforms.bounce.value?.dispose();uniforms.sidelights.value?.dispose();uniforms.polish.value?.dispose();uniforms.woods.value?.dispose();uniforms.surroundings?.value.dispose();
      uniforms.legends.value?.dispose();uniforms.grain.value.dispose();uniforms.veneer.value.dispose();
      room?.dispose();album?.dispose();fixed?.dispose();target.dispose();material.dispose();cameraMaterial.dispose();depth.dispose();lay.dispose();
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
      varying vec3 at;
      varying float thin;
      uniform float hdr;
      void main(){
        xy=position.xy*2.;
        thin=1.-smoothstep(.3,.7,length(instanceMatrix[0].xyz));
        tint=instanceColor;
        ${kind==='shade'?'':`if(hdr>.5){
          float power=max(.0001,max(tint.r,max(tint.g,tint.b)));
          tint*=tint/power*(.106+.59*power);
        }`}
        vec4 p=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        ${kind==='halo' ? 'p.xy+=position.xy*length(instanceMatrix[0].xyz);'
          :'p=viewMatrix*instanceMatrix*vec4(position,1.);'}
        at=(instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*p;
        ${kind==='halo'?`// A halo is a flat card. Test it a little nearer the lens, so that
        // the corners of whatever it surrounds do not slice through it.
        vec4 near=projectionMatrix*(p+vec4(0.,0.,min(1.1,.15*length(instanceMatrix[0].xyz)),0.));
        if(near.w>.1)gl_Position.z=near.z/near.w*gl_Position.w;`:''}
      }`,
    fragmentShader:`
      varying vec2 xy;
      varying vec3 tint;
      varying vec3 at;
      varying float thin;
      void main(){
        float r=length(xy);
        ${kind==='beam'?`
          float a=1.-smoothstep(0.,.11+.84*(1.-xy.y)*.5,abs(xy.x));
          gl_FragColor=vec4(tint,a*a*(.45+.5*xy.y)*smoothstep(-1.,-.45,xy.y));
          // Light only shows where there is haze to catch it, and haze drifts
          // about in banks.
          float bank=sin(at.y*.83+1.7*sin(at.x*.47+at.z*.31))+.6*sin(at.y*1.9-at.x*1.1+2.);
          // A laser is thin enough to show every wisp it passes through.
          float wisp=sin(at.y*4.3+2.1*sin(at.y*1.3+at.x))*.6+.4*sin(at.y*11.+at.x*5.);
          gl_FragColor.a*=max(.1,.8+.28*bank+thin*(.55*wisp+.3*bank-.15));`
          :kind==='shade'?`gl_FragColor=vec4(0.,0.,0.,tint.x*(1.-smoothstep(.55,1.,r)));`
          :`gl_FragColor=vec4(tint,pow(max(0.,1.-r),3.)*.77+.23*exp(-95.*r*r));`}
      }`
  });
}
