import * as T from '../vendor/three.module.min.js';
import {Shafts} from './shafts.js';
import {film} from './film.js';

// Extract coloured highlights before grading. Restrict the blur passes to
// small buffers even on high-DPI displays.
const vertex=`
varying vec2 at;
void main(){
  at=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`;
const header=`
varying vec2 at;
uniform sampler2D source;
uniform vec2 stepUV;
`;
const extract=`
uniform float hdr;
vec3 bright(vec2 p) {
  vec3 c=texture2D(source,p).rgb;
  float v=max(c.r,max(c.g,c.b));
  if(hdr>.5)return c*smoothstep(.41,1.48,v)*min(1.,8./max(.01,v));
  return c*smoothstep(.54,.99,v);
}
void main(){
  vec2 d=stepUV;
  gl_FragColor=vec4(.25*(bright(at+d)+bright(at-d)+
    bright(at+vec2(d.x,-d.y))+bright(at+vec2(-d.x,d.y))),1.);
}`;
const blur=`
void main(){
  vec3 c=texture2D(source,at).rgb*.227;
  for(int i=-1;i<=1;i+=2){
    vec2 d=stepUV*float(i);
    c+=.3162*texture2D(source,at+1.385*d).rgb;
    c+=.0703*texture2D(source,at+3.231*d).rgb;
  }
  gl_FragColor=vec4(c,1.);
}`;

// Reproject the last resolved frame using the current depth. Clip history
// to the local colour range so quick strikers and new lights stay sharp.
// Store projected depth in alpha, with more precision close to the lens.
const resolve=`
uniform sampler2D history,depth;
uniform mat4 toPrevious;
uniform bool nativeSize;
uniform float accumulate,settled,nearClip,farClip;
float packDistance(float d){
  float z=nearClip*farClip/(farClip-d*(farClip-nearClip));
  return z/(z+8.);
}
void main(){
  // Closest covered subsample owns the motion vector. One arbitrarily
  // chosen depth texel can switch between a fine wire and the far wall.
  vec2 sub=stepUV*vec2(.25,-.25);
  float z=nativeSize?textureLod(depth,at,0.).r:
          min(min(textureLod(depth,at+sub,0.).r,textureLod(depth,at-sub,0.).r),
              min(textureLod(depth,at+sub.xx,0.).r,textureLod(depth,at-sub.xx,0.).r));
  vec3 center=texture2D(source,at).rgb;
  if(settled>.5){
    // The same picture again, from other sample points. Average them all.
    gl_FragColor=vec4(mix(center,texture2D(history,at).rgb,settled/(settled+1.)),packDistance(z));
    return;
  }
  vec2 x=vec2(stepUV.x,0.),y=vec2(0.,stepUV.y);
  vec3 l=texture2D(source,at-x).rgb,r=texture2D(source,at+x).rgb;
  vec3 t=texture2D(source,at+y).rgb,b=texture2D(source,at-y).rgb;
  vec3 lo=min(center,min(min(l,r),min(t,b)));
  vec3 hi=max(center,max(max(l,r),max(t,b)));
  // Short spatial edge filter also covers first frames, orbit and cuts.
  vec3 mean=(l+r+t+b)*.25;
  vec3 line=mix((l+r)*.5,(t+b)*.5,smoothstep(-.08,.08,length(l-r)-length(t-b)));
  float edge=smoothstep(.08,.48,length(hi-lo));
  vec3 current=mix(center,mix(line,mean,.52),edge*.269);
  vec4 old=toPrevious*vec4(vec3(at,z)*2.-1.,1.);
  vec3 prev=old.xyz/max(.0001,old.w)*.5+.5;
  vec4 past=texture2D(history,prev.xy);
  float disocclusion=abs(past.a-packDistance(clamp(prev.z,0.,1.)));
  float valid=accumulate*(1.-.33*smoothstep(.005,.026,disocclusion));
  if(old.w<=0.||any(greaterThan(abs(prev.xy-.5),vec2(.5))))valid=0.;
  vec3 clipped=clamp(past.rgb,lo-.012-.08*(hi-lo),hi+.012+.08*(hi-lo));
  float change=length(clipped-current);
  float trust=1.-smoothstep(.248,.76,change)*.435;
  gl_FragColor=vec4(mix(current,clipped,valid*.91*trust),packDistance(z));
}`;

// Keep a half-size copy of the lit frame for reflections in the next one.
const remember=`
uniform sampler2D depth;
uniform float nearClip,farClip;
void main(){
  float z=textureLod(depth,at,0.).r;
  gl_FragColor=vec4(min(texture2D(source,at).rgb,vec3(14.)),nearClip*farClip/(farClip-z*(farClip-nearClip)));
}`;

// Meter the lit scene on a coarse grid, as a camera would. The middle of
// the frame counts most. One texel keeps the running average of the log.
const meter=`
uniform sampler2D before;
uniform float rate;
void main(){
  float sum=0.,total=0.;
  for(int j=0;j<14;j++)for(int i=0;i<14;i++){
    vec2 uv=(vec2(i,j)+.5)/14.,d=uv-.5;
    float w=exp(-4.*dot(d,d));
    sum+=w*log(.002+min(4.,dot(textureLod(source,uv,0.).rgb,vec3(.27,.63,.1))));
    total+=w;
  }
  float last=texelFetch(before,ivec2(0),0).r;
  gl_FragColor=vec4(mix(last,sum/total,rate),0.,0.,1.);
}`;

const composite=`
${film}
uniform bool nativeSize;
uniform float hdr;
uniform sampler2D depth,glow,veil,shafts,metered;
uniform float nearClip,farClip,focus,club,aperture,tick,spin;
uniform vec2 frustum,outputPixel;
float sq(float a){return a*a;}
float distanceToLens(vec2 uv){
  float z=textureLod(depth,uv,0.).x;
  return (nearClip*farClip)/(farClip-z*(farClip-nearClip));
}
vec3 reconstruct(vec2 uv,float z){
  return vec3((uv-.5)*frustum,-1.)*z;
}
// Contact shading follows the animated keys, rods and finger pads.
float occlusion(float d,float noise){
  vec3 p=reconstruct(at,d);
  // Step towards whichever neighbour lies on the same surface. Screen
  // derivatives come in blocks of two pixels and bead along thin trim.
  vec2 e=vec2(outputPixel.x,0.),f=vec2(0.,outputPixel.y);
  vec3 r=reconstruct(at+e,distanceToLens(at+e))-p,l=p-reconstruct(at-e,distanceToLens(at-e));
  vec3 t=reconstruct(at+f,distanceToLens(at+f))-p,b=p-reconstruct(at-f,distanceToLens(at-f));
  vec3 normal=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b)+vec3(0.,0.,1e-10));
  float radius=clamp(.04*d,.08,.47);
  float phase=noise*6.2831853;
  vec2 u=vec2(cos(phase),sin(phase));
  float blocked=0.;
  for(int i=0;i<12;i++){
    u=mat2(-.73737,-.67549,.67549,-.73737)*u;
    vec2 uv=at+u*(.04+.0068*float(i*i))*radius/(d*frustum);
    vec3 ray=reconstruct(uv,distanceToLens(uv))-p;
    float gap=length(ray);
    blocked+=max(0.,(dot(ray,normal)-.0015)/max(.0001,gap)-.09)
      *(1.-smoothstep(.15*radius,radius,gap));
  }
  return clamp(1.-blocked*.2,.3,1.);
}
void main(){
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))+tick*.618034);
  float d0=distanceToLens(at);
  float discontinuity=smoothstep(.012,.083,fwidth(d0)/d0);
  // Depth is too coarse to shade contacts across the river.
  float near=1.-smoothstep(34.,42.,d0);
  float ao=near>0.?mix(1.,occlusion(d0,grain),.96*(1.-discontinuity)*near):1.;
  // Integrate across the *display* pixel. The two grids rarely line up,
  // and a few bilinear lookups would turn thin bright trim into beads.
  ivec2 size=textureSize(source,0);
  vec2 texel=at*vec2(size)-.5;
  ivec2 corner=ivec2(floor(texel))-1;
  float ratio=outputPixel.x*float(size.x),sharp=.5/max(.1,sq(.39*ratio));
  vec3 c=vec3(0.),bounded=vec3(0.);
  float sum=0.;
  for(int j=0;j<4;j++)for(int i=0;i<4;i++){
    ivec2 q=corner+ivec2(i,j);
    vec2 d=vec2(q)-texel;
    float w=exp(-sharp*dot(d,d));
    vec3 s=texelFetch(source,clamp(q,ivec2(0),size-1),0).rgb;
    c+=s*w;bounded+=sqrt(s)*w;sum+=w;
  }
  c/=sum;bounded/=sum;
  if(hdr>.5)c=mix(c,bounded*bounded,.64);
  // A thin-lens circle of confusion. Background samples falling on
  // a focused silhouette do not drag a bright edge across the subject.
  vec2 sub=outputPixel*vec2(.25,-.25);
  // With matching grids all four taps hit the same nearest depth texel.
  float plane=nativeSize?d0:min(min(distanceToLens(at+sub),distanceToLens(at-sub)),
                  min(distanceToLens(at+sub.xx),distanceToLens(at-sub.xx)));
  float radius=focus>0.?clamp((abs(1.-focus/plane)-.105)*aperture,0.,6.4):
    club*.5*smoothstep(31.,46.,plane);
  if(radius>.33){
    vec2 d=outputPixel*radius;
    float swing=1.0078+spin*2.399963,inset=fract(.6+spin*.618034);
    vec2 p=vec2(cos(swing),sin(swing));
    mat2 turn=mat2(-.73737,-.67549,.67549,-.73737);
    float total=1.;
    for(int i=0;i<16;i++){
      p=turn*p;
      vec2 tap=at+p*d*sqrt((float(i)+inset)/16.);
      float z=distanceToLens(tap);
      float weight=plane>focus ? smoothstep(.91,1.06,z/(focus>0.?focus:34.)):1.;
      c+=min(vec3(12.),textureLod(source,tap,0.).rgb)*weight;
      total+=weight;
    }
    c/=total;
  }
  vec3 spread=texture2D(veil,at).rgb;
  vec3 bloom=texture2D(glow,at).rgb;
  vec2 edge=at*(1.-at);
  float vignette=smoothstep(0.,.06,edge.x*edge.y);
  float peak=max(c.r,max(c.g,c.b));
  if(hdr>.5){
    c*=mix(ao,1.,smoothstep(.7,2.2,peak));
    c+=(.044*bloom+.026*spread)*(.6+club*.85);
    c+=texture2D(shafts,at).rgb;
    // Open up for the dark inside of the piano, and barely at all for a
    // night skyline. A partial correction keeps dark scenes dark.
    float level=texelFetch(metered,ivec2(0),0).r;
    float under=mix(-2.45,-3.03,club)-level;
    float exposure=min(exp(.25*min(0.,under)+1.25*max(0.,under-.45)),mix(3.4,1.2,club));
    // Balance for the tungsten key, as a stage photographer would: keys and
    // paper come out nearly white, and the wood keeps some of its warmth.
    c*=mix(vec3(.8835,1.,1.357),vec3(1.),club);
    c=develop(c*(.82+.25*vignette)*exposure);
  }else{
    c+=.72*texture2D(shafts,at).rgb;
    c*=mix(sqrt(ao),1.,smoothstep(.45,.98,peak))*(.91+.12*vignette);
    c+=(.42*bloom+.43*spread)*(.33+club*.42)*(1.06-.55*c);
  }
  float luma=dot(c,vec3(.27,.63,.10));
  c=mix(vec3(luma),c,1.045);
  gl_FragColor=vec4(c+(grain-.5)*.008,1.);
}`;

function pass(fragmentShader,extra={}){
  return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:header+fragmentShader,
    uniforms:{source:{value:null},stepUV:{value:new T.Vector2()},...extra},
    depthTest:false,depthWrite:false});
}

// Clip before the perspective divide. During close-ups the lid can cross
// behind the eye, even when just a sliver of it is in the picture.
function visibleLid(outline,frustum){
  for(const plane of frustum.planes){
    const clipped=[];
    let a=outline.at(-1),da=plane.distanceToPoint(a)+.04;
    for(const b of outline){
      // Leave room for the bevel and the curved edge between outline points.
      const db=plane.distanceToPoint(b)+.04;
      if((da<0)!==(db<0))clipped.push(a.clone().lerp(b,da/(da-db)));
      if(db>=0)clipped.push(b);
      a=b;da=db;
    }
    if(!clipped.length)return clipped;
    outline=clipped;
  }
  return outline;
}

// A one-pixel change in crop would otherwise destroy and reallocate the
// multisample buffers and mip chain. Round up and leave a little slack.
function mirrorSize(required,current){
  required=Math.max(8,required);
  if(required<=current&&required>current-64)return current;
  return 32*Math.ceil(required/32);
}

export class Lens {
  constructor(samples,hdr=false,tiled=false){
    this.tiled=tiled;
    this.samples=samples;
    this.singlePass=false;
    this.nativeSize={value:false};
    this.hdr={value:+hdr};
    const type=hdr?T.HalfFloatType:T.UnsignedByteType;
    this.reflection=new T.WebGLRenderTarget(1,1,{type,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    // Mirrors need depth testing while drawing, but only colour is sampled.
    this.keyboard=new T.WebGLRenderTarget(1,1,{type,samples,resolveDepthBuffer:false});
    this.lidImage=new T.WebGLRenderTarget(1,1,{type,samples,resolveDepthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    this.lidView=new T.Matrix4();this.crop=new T.Matrix4();this.lidPoint=new T.Vector4();
    this.lidFrustum=new T.Frustum();
    this.black=new T.Color(0);
    this.mirrorCamera=new T.PerspectiveCamera();
    this.forward=new T.Vector3();
    this.scene=new T.Scene();
    this.camera=new T.Camera();
    this.extract=pass(extract,{hdr:this.hdr});this.blur=pass(blur);
    this.main=new T.WebGLRenderTarget(1,1,{samples,type,depthTexture:new T.DepthTexture(1,1)});
    if(hdr){
      this.memory=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      this.remember=pass(remember,{depth:{value:this.main.depthTexture},nearClip:{value:0},farClip:{value:0}});
    }
    this.meters=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter}));
    this.meter=pass(meter,{before:{value:null},rate:{value:1}});
    this.shafts=new Shafts(this.main.depthTexture,type);
    this.frames=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false}));
    this.tick=0;
    this.flip=0;
    this.previous=new T.Matrix4();this.current=new T.Matrix4();
    this.aa=pass(resolve,{nativeSize:this.nativeSize,history:{value:null},depth:{value:this.main.depthTexture},
      accumulate:{value:0},settled:{value:0},toPrevious:{value:new T.Matrix4()},nearClip:{value:0},farClip:{value:0}});
    const small=(type)=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
    this.image=small();
    // Restore the acutance lost in resampling, without halos: the result
    // never leaves the range of the neighbouring pixels by much.
    // Then the last traits of a real camera: corners a little softer than
    // the middle, with a trace of colour fringing, and sensor grain that
    // shows in the shadows. Grain comes last, or averaging would remove it.
    this.output=pass(`uniform float seed,grit;
    float speck(vec2 p){
      vec3 q=fract(vec3(p.xyx)*.1031+seed*.0137);
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float bell(vec2 p){return speck(p)+speck(p+vec2(37.,91.))-1.;}
    void main(){
      vec2 x=vec2(stepUV.x,0.),y=vec2(0.,stepUV.y);
      vec2 off=at-.5;
      float far=smoothstep(.12,.5,dot(off,off));
      vec2 fringe=normalize(off+1e-5)*stepUV*.9*far;
      vec3 c=texture2D(source,at).rgb;
      c.r=mix(c.r,texture2D(source,at+fringe).r,step(.001,far));
      c.b=mix(c.b,texture2D(source,at-fringe).b,step(.001,far));
      vec3 l=texture2D(source,at-x).rgb,r=texture2D(source,at+x).rgb;
      vec3 t=texture2D(source,at+y).rgb,b=texture2D(source,at-y).rgb;
      vec3 lo=min(c,min(min(l,r),min(t,b))),hi=max(c,max(max(l,r),max(t,b)));
      c=clamp(c+(c-.25*(l+r+t+b))*mix(.62,.05,far),lo-.045,hi+.045);
      // Neighbouring pixels share some grain, as they do after demosaicing.
      vec2 p=gl_FragCoord.xy;
      float shared=.6*bell(p)+.25*(bell(p+vec2(1.,0.))+bell(p+vec2(0.,1.)));
      vec3 tint=vec3(bell(p+211.),0.,bell(p+467.))*.35;
      float luma=dot(c,vec3(.27,.63,.1));
      float amount=.019*smoothstep(.0,.14,luma)*(1.-.7*smoothstep(.25,.85,luma))+.0035;
      gl_FragColor=vec4(c+(shared+tint)*amount*grit,1.);
    }`,{seed:{value:0},grit:{value:1}});
    this.temp=small(type);this.glow=small(type);this.veil=small(type);this.wide=small(type);
    this.finish=pass(composite,{nativeSize:this.nativeSize,hdr:this.hdr,shafts:{value:this.shafts.buffer.texture},aperture:{value:5.8},
      metered:{value:null},depth:{value:this.main.depthTexture},glow:{value:this.glow.texture},veil:{value:this.veil.texture},
      frustum:{value:new T.Vector2()},outputPixel:{value:new T.Vector2()},nearClip:{value:0},farClip:{value:0},focus:{value:0},club:{value:0},tick:{value:0},spin:{value:0}
    });
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.extract);
    this.quad.frustumCulled=false;
    this.scene.add(this.quad);
  }
  // Three leaves the multisample draw buffer bound after resolving it.
  // A direct render-to-texture target has no separate scratch colour.
  // Keep its texture and the main depth texture for the lens filters.
  discardScratch(renderer,target){
    if(!this.tiled)return;
    const gl=renderer.getContext();
    if(target.samples>0&&!renderer.extensions.has('WEBGL_multisampled_render_to_texture')){
      gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
    }else if(target!==this.main){
      gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER,[gl.DEPTH_ATTACHMENT]);
    }
  }
  // A small independent planar reflection only sees the key shapes.
  // The texture follows each key's actual transform during a chord.
  reflectKeys(renderer,rig,camera,width,height){
    const {fallboard,surfaces:{uniforms:u}}=rig;
    u.keyImage.value=null;
    u.keySheen.value=0;
    if(!fallboard)return;
    const {normal,point,plane}=fallboard;
    const distance=camera.position.distanceTo(point);
    const offset=plane.distanceToPoint(camera.position);
    if(distance>=9||offset<.01)return;
    const m=this.mirrorCamera,target=this.keyboard;
    m.layers.set(3);
    m.projectionMatrix.copy(camera.projectionMatrix);
    m.position.copy(camera.position).addScaledVector(normal,-2*offset);
    camera.getWorldDirection(this.forward).reflect(normal);
    m.up.copy(camera.up).reflect(normal);
    m.lookAt(this.forward.add(m.position));
    m.updateMatrixWorld();
    target.setSize(Math.max(1,Math.round(width*.7)),Math.max(1,Math.round(height*.7)));
    const bg=rig.scene.background;
    rig.scene.background=this.black;
    renderer.setRenderTarget(target);
    renderer.render(rig.scene,m);
    this.discardScratch(renderer,target);
    rig.scene.background=bg;
    u.keyMatrix.value.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse);
    u.keyImage.value=target.texture;
    u.keySheen.value=Math.min(1,(9-distance)/2);
  }
  // Mirror the stage in whichever face of the piano lid is in view. The
  // projection is cropped to the lid, so few pixels need shading.
  reflectLid(renderer,rig,camera,width,height){
    const u=rig.surfaces.uniforms;
    u.lidShare.value=0;u.lidImage.value=null;
    const face=rig.lid?.find(f=>f.plane.distanceToPoint(camera.position)>.02);
    if(!face)return;
    const {plane,outline}=face,m=this.mirrorCamera,offset=plane.distanceToPoint(camera.position);
    m.layers.mask=camera.layers.mask;
    m.projectionMatrix.copy(camera.projectionMatrix);
    m.position.copy(camera.position).addScaledVector(plane.normal,-2*offset);
    camera.getWorldDirection(this.forward).reflect(plane.normal);
    m.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(plane.normal);
    m.lookAt(this.forward.add(m.position));
    m.updateMatrixWorld();
    const view=this.lidView.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse),q=this.lidPoint;
    let x0=1,x1=-1,y0=1,y1=-1;
    for(const p of visibleLid(outline,this.lidFrustum.setFromProjectionMatrix(view))){
      q.set(p.x,p.y,p.z,1).applyMatrix4(view);
      x0=Math.min(x0,q.x/q.w);x1=Math.max(x1,q.x/q.w);y0=Math.min(y0,q.y/q.w);y1=Math.max(y1,q.y/q.w);
    }
    x0=Math.max(-1,x0-.02);y0=Math.max(-1,y0-.02);x1=Math.min(1,x1+.02);y1=Math.min(1,y1+.02);
    if(x1-x0<.03||y1-y0<.03)return;
    const sx=2/(x1-x0),sy=2/(y1-y0);
    this.crop.set(sx,0,0,-(x0+x1)/(x1-x0),0,sy,0,-(y0+y1)/(y1-y0),0,0,1,0,0,0,0,1);
    m.projectionMatrix.premultiply(this.crop);
    this.lidImage.setSize(mirrorSize(width*.85/sx,this.lidImage.width),
      mirrorSize(height*.85/sy,this.lidImage.height));
    const {normal,constant}=plane;
    u.mirror.value=null;u.reflecting.value=1;
    const strength=u.reflectionStrength.value;
    u.reflectionStrength.value=0;
    u.clip.value.set(normal.x,normal.y,normal.z,constant-.02);
    renderer.setRenderTarget(this.lidImage);
    renderer.render(rig.scene,m);
    this.discardScratch(renderer,this.lidImage);
    u.clip.value.set(0,1,0,-.002);
    u.reflecting.value=0;u.reflectionStrength.value=strength;
    if(strength)u.mirror.value=this.reflection.texture;
    u.lidMatrix.value.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse);
    u.lidPlane.value.set(normal.x,normal.y,normal.z,constant);
    u.lidImage.value=this.lidImage.texture;
    u.lidShare.value=1;
  }
  // Reflect the current stage, including moving laser fans and emitters.
  // Lacquered wood needs a softer reflection than the rooftop floor.
  reflect(renderer,rig,camera,width,height){
    const m=this.mirrorCamera,target=this.reflection;
    const divisor=rig.electronic?2:3;
    target.setSize(Math.max(1,Math.floor(width/divisor)),Math.max(1,Math.floor(height/divisor)));
    const uniforms=rig.surfaces.uniforms;
    m.layers.mask=camera.layers.mask;
    m.projectionMatrix.copy(camera.projectionMatrix);
    m.position.copy(camera.position);
    m.position.y=(rig.electronic?-.044:0)-m.position.y;
    camera.getWorldDirection(this.forward);
    this.forward.y*=-1;
    m.up.set(0,-1,0);
    m.lookAt(this.forward.add(m.position));
    m.updateMatrixWorld();
    uniforms.mirror.value=null;
    uniforms.reflecting.value=1;
    uniforms.reflectionStrength.value=0;
    renderer.setRenderTarget(target);
    renderer.render(rig.scene,m);
    this.discardScratch(renderer,target);
    uniforms.mirrorMatrix.value.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse);
    uniforms.mirror.value=target.texture;
    uniforms.reflecting.value=0;
    uniforms.reflectionStrength.value=1;
  }
  draw(renderer,rig,camera,focus,width,height,playing,cut,quality=1,aperture=5.8,refined=0,profile){
    // Turn every sampling pattern a little further each frame, so its
    // noise averages out. A fresh still always starts from the same one.
    this.tick=playing||refined?(this.tick+1)%987:0;
    this.finish.uniforms.tick.value=this.tick;
    // Moving grain is far more visible than grain in a still.
    this.output.uniforms.seed.value=playing?this.tick:0;
    this.output.uniforms.grit.value=playing?.3:1;
    rig.surfaces.uniforms.tick.value=this.finish.uniforms.spin.value=refined?this.tick:0;
    const reach=refined?.00034*Math.sqrt((refined*.618034)%1):0,turn=refined*2.399963;
    rig.surfaces.uniforms.wobble.value.set(reach*Math.cos(turn),reach*Math.sin(turn));
    if(refined){
      const e=camera.projectionMatrix.elements;
      e[8]+=2*((refined*.754878)%1-.5)/width;e[9]+=2*((refined*.569840)%1-.5)/height;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    // Sample small and medium stages above display resolution. Preserve
    // a fixed pixel grid so paused shots and fine wires stay still.
    const displayW=width,displayH=height;
    this.finish.uniforms.outputPixel.value.set(1/width,1/height);
    // Avoid reallocating every buffer for a negligible change near the
    // pixel cap. Keep the higher sample density in that case.
    const limit=Math.min(2,Math.sqrt(4400000/(width*height)));
    const adaptive=profile?.level>0;
    const scale=profile?1:Math.max(1,quality*2>=limit*.97?limit:quality*2);
    width=Math.round(width*scale);height=Math.round(height*scale);
    this.nativeSize.value=width===displayW&&height===displayH;
    const samples=profile?.msaa===false?0:this.samples;
    if(samples!==this.main.samples){
      // Rebuild the framebuffer even in a small split view where the
      // canvas dimensions may stay the same across a sampling change.
      this.main.dispose();
      this.main.samples=samples;
      this.lastRig=null;
    }
    rig.surfaces.uniforms.hdr.value=this.hdr.value;
    rig.setSecondary(true);
    try{
      rig.surfaces.shadowPass(renderer,rig.scene,camera,refined>0,profile?.shadowSize);
      const floor=profile?(rig.electronic?profile.rooftop:profile.floor):rig.electronic||quality>.72;
      const lid=profile?profile.lid:quality>.72;
      if(adaptive&&(floor||lid))rig.setSecondary(true,true);
      if(floor)this.reflect(renderer,rig,camera,width,height);
      else rig.surfaces.uniforms.reflectionStrength.value=0;
      if(lid)this.reflectLid(renderer,rig,camera,width,height);
      else rig.surfaces.uniforms.lidShare.value=0;
    }finally{
      rig.setSecondary(false);
    }
    this.reflectKeys(renderer,rig,camera,width,height);
    const w=Math.max(1,width>>2),h=Math.max(1,height>>2);
    this.main.setSize(width,height);
    this.temp.setSize(w,h);this.glow.setSize(w,h);
    this.veil.setSize(Math.max(1,w>>1),Math.max(1,h>>1));
    this.wide.setSize(this.veil.width,this.veil.height);
    const projection=camera.projectionMatrix;
    const previous=this.frames[this.flip],resolved=this.frames[1-this.flip];
    const reuse=this.lastRig===rig&&this.lastCut===cut&&previous.width===displayW&&previous.height===displayH&&this.highWidth===width&&this.highHeight===height;
    camera.updateMatrixWorld();
    this.current.multiplyMatrices(projection,camera.matrixWorldInverse);
    const a=this.aa.uniforms;
    a.toPrevious.value.copy(this.current).invert().premultiply(this.previous);
    a.history.value=previous.texture;
    a.accumulate.value=reuse&&playing?1:0;
    a.settled.value=reuse?refined:0;
    a.nearClip.value=camera.near;a.farClip.value=camera.far;
    const filter=(mat,source,dest,x,y)=>{
      this.quad.material=mat;
      mat.uniforms.source.value=source.texture;
      mat.uniforms.stepUV.value.set(x,y);
      renderer.setRenderTarget(dest);
      renderer.render(this.scene,this.camera);
    };
    // The mirror and software path retain the inexpensive beam quads.
    rig.beams.layers.set(4);
    const detail=adaptive?(focus?profile.close:profile.wide):0;
    if(detail)rig.setDetail(detail);
    try{
      const {uniforms:s}=rig.surfaces;
      const material=this.singlePass?rig.surfaces.cameraMaterial:rig.surfaces.material;
      if(this.singlePass)for(const b of rig.batches)if(b.surface)b.material=material;
      const recall=this.memory&&(profile?profile.trace:quality>.72);
      // There is nothing to reflect yet right after a cut. Light the new
      // view once without traced reflections, then use that frame.
      const known=recall&&this.lastRig===rig&&this.lastCut===cut&&this.known;
      // During adaptive playback seed the reflection history as part of
      // the cut itself, without paying for a second full-stage draw.
      const first=known||!recall||profile?1:0;
      for(let pass=first;pass<2;pass++){
        const trace=pass&&recall&&(known||first===0);
        s.memory.value=trace?this.memory.texture:null;
        s.recall.value=trace?1:0;
        renderer.setRenderTarget(this.main);
        // The first draw fills depth, either up front or alongside colour.
        // The traced redraw on a cut reuses that depth in both cases.
        const prepass=!this.singlePass&&pass===first;
        if(prepass)rig.prepareDepth();
        renderer.autoClearDepth=pass===first;
        material.depthWrite=this.singlePass&&pass===first;
        try{renderer.render(rig.scene,camera);}
        finally{
          if(prepass)rig.scene.remove(rig.depthGroup);
          material.depthWrite=true;
          renderer.autoClearDepth=true;
        }
        // The second draw on a camera cut still tests the first draw's depth.
        if(pass===1)this.discardScratch(renderer,this.main);
        if(recall){
          this.memory.setSize(Math.max(1,width>>1),Math.max(1,height>>1));
          this.remember.uniforms.nearClip.value=camera.near;
          this.remember.uniforms.farClip.value=camera.far;
          s.memory.value=null;
          filter(this.remember,this.main,this.memory,0,0);
          s.memoryMatrix.value.copy(this.current);
        }
      }
      this.known=!!recall;
      this.shafts.draw(renderer,rig,camera,displayW,displayH);
    }finally{
      if(detail)rig.setDetail(0);
      if(this.singlePass)for(const b of rig.batches)if(b.surface)b.material=rig.surfaces.material;
      rig.beams.layers.set(1);
    }
    // A paused exposure used to copy the same texel from meter to meter.
    const same=this.lastRig===rig&&this.lastCut===cut;
    if(this.hdr.value&&(!same||playing)){
      this.meters.reverse();
      this.meter.uniforms.before.value=this.meters[1].texture;
      this.meter.uniforms.rate.value=same?.02:1;
      filter(this.meter,this.main,this.meters[0],0,0);
      this.finish.uniforms.metered.value=this.meters[0].texture;
    }
    this.previous.copy(this.current);
    this.lastRig=rig;this.lastCut=cut;
    this.flip=1-this.flip;
    this.highWidth=width;this.highHeight=height;
    resolved.setSize(displayW,displayH);
    this.image.setSize(displayW,displayH);

    filter(this.extract,this.main,this.glow,1/width,1/height);
    filter(this.blur,this.glow,this.temp,1/w,0);
    filter(this.blur,this.temp,this.glow,0,1/h);
    filter(this.blur,this.glow,this.wide,4/w,0);
    filter(this.blur,this.wide,this.veil,0,4/h);
    const u=this.finish.uniforms;
    u.club.value=+rig.electronic;
    u.nearClip.value=camera.near;u.farClip.value=camera.far;
    u.focus.value=focus;
    u.aperture.value=aperture;
    const frame=2*Math.tan(camera.fov*Math.PI/360);
    u.frustum.value.set(camera.aspect*frame,frame);
    // Filter the integrated image at display resolution. Depth-of-field,
    // contact shading and bloom now share the history of the lit surface.
    filter(this.finish,this.main,this.image,1/width,1/height);
    filter(this.aa,this.image,resolved,1/displayW,1/displayH);
    filter(this.output,resolved,null,1/displayW,1/displayH);
    if(refined)camera.updateProjectionMatrix();
  }
}
