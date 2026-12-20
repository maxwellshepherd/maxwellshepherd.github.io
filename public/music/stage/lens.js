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
uniform float accumulate,nearClip,farClip;
float packDistance(float d){
  float z=nearClip*farClip/(farClip-d*(farClip-nearClip));
  return z/(z+8.);
}
void main(){
  // Closest covered subsample owns the motion vector. One arbitrarily
  // chosen depth texel can switch between a fine wire and the far wall.
  vec2 sub=stepUV*vec2(.25,-.25);
  float z=min(min(textureLod(depth,at+sub,0.).r,textureLod(depth,at-sub,0.).r),
              min(textureLod(depth,at+sub.xx,0.).r,textureLod(depth,at-sub.xx,0.).r));
  vec3 center=texture2D(source,at).rgb;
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
  vec3 clipped=clamp(past.rgb,lo-.009,hi+.009);
  float change=length(clipped-current);
  float trust=1.-smoothstep(.248,.76,change)*.435;
  gl_FragColor=vec4(mix(current,clipped,valid*.855*trust),packDistance(z));
}`;


const composite=`
${film}
uniform float hdr;
uniform sampler2D depth,glow,veil,shafts;
uniform float nearClip,farClip,focus,club,aperture;
uniform vec2 frustum,outputPixel;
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
  vec3 normal=normalize(cross(dFdx(p),dFdy(p))+vec3(0.,0.,1e-10));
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
  return clamp(1.-blocked*.159,.38,1.);
}
void main(){
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  float d0=distanceToLens(at);
  float discontinuity=smoothstep(.012,.083,fwidth(d0)/d0);
  float ao=mix(1.,occlusion(d0,grain),.88*(1.-discontinuity));
  // Integrate across the *display* pixel. A single bilinear lookup
  // undersamples diagonals whenever the two grids are out of alignment.
  vec2 h=outputPixel*.272;
  vec3 a=texture2D(source,at+h).rgb,b=texture2D(source,at-h).rgb;
  vec3 e=texture2D(source,at+vec2(h.x,-h.y)).rgb,f=texture2D(source,at+vec2(-h.x,h.y)).rgb;
  vec3 c=(a+b+e+f)*.25;
  if(hdr>.5){
    vec3 bounded=.25*(sqrt(a)+sqrt(b)+sqrt(e)+sqrt(f));
    c=mix(c,bounded*bounded,.64);
  }
  // A thin-lens circle of confusion. Background samples falling on
  // a focused silhouette do not drag a bright edge across the subject.
  vec2 sub=outputPixel*vec2(.25,-.25);
  float plane=min(min(distanceToLens(at+sub),distanceToLens(at-sub)),
                  min(distanceToLens(at+sub.xx),distanceToLens(at-sub.xx)));
  float radius=focus>0.?clamp((abs(1.-focus/plane)-.105)*aperture,0.,6.4):
    club*3.1*smoothstep(35.,54.,plane);
  if(radius>.33){
    vec2 d=outputPixel*radius;
    vec2 p=vec2(.53,.84);
    mat2 turn=mat2(-.73737,-.67549,.67549,-.73737);
    float total=1.;
    for(int i=0;i<16;i++){
      p=turn*p;
      vec2 tap=at+p*d*sqrt((float(i)+.6)/16.);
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
    c+=(.057*bloom+.049*spread)*(.6+club*.48);
    c+=texture2D(shafts,at).rgb;
    c=develop(c*(.82+.25*vignette));
  }else{
    c+=.72*texture2D(shafts,at).rgb;
    c*=mix(sqrt(ao),1.,smoothstep(.45,.98,peak))*(.91+.12*vignette);
    c+=(.42*bloom+.43*spread)*(.33+club*.42)*(1.06-.55*c);
  }
  float luma=dot(c,vec3(.27,.63,.10));
  c=mix(vec3(luma),c,1.045);
  gl_FragColor=vec4(c+(grain-.5)*.005,1.);
}`;

function pass(fragmentShader,extra={}){
  return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:header+fragmentShader,
    uniforms:{source:{value:null},stepUV:{value:new T.Vector2()},...extra},
    depthTest:false,depthWrite:false});
}
export class Lens {
  constructor(samples,hdr=false){
    this.hdr={value:+hdr};
    const type=hdr?T.HalfFloatType:T.UnsignedByteType;
    this.reflection=new T.WebGLRenderTarget(1,1,{type,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    this.keyboard=new T.WebGLRenderTarget(1,1,{type});
    this.black=new T.Color(0);
    this.mirrorCamera=new T.PerspectiveCamera();
    this.forward=new T.Vector3();
    this.scene=new T.Scene();
    this.camera=new T.Camera();
    this.extract=pass(extract,{hdr:this.hdr});this.blur=pass(blur);
    this.main=new T.WebGLRenderTarget(1,1,{samples,type,depthTexture:new T.DepthTexture(1,1)});
    this.shafts=new Shafts(this.main.depthTexture,type);
    this.frames=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false}));
    this.flip=0;
    this.previous=new T.Matrix4();this.current=new T.Matrix4();
    this.aa=pass(resolve,{history:{value:null},depth:{value:this.main.depthTexture},
      accumulate:{value:0},toPrevious:{value:new T.Matrix4()},nearClip:{value:0},farClip:{value:0}});
    const small=(type)=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
    this.image=small();
    this.output=pass('void main(){gl_FragColor=vec4(texture2D(source,at).rgb,1.);}');
    this.temp=small(type);this.glow=small(type);this.veil=small(type);this.wide=small(type);
    this.finish=pass(composite,{hdr:this.hdr,shafts:{value:this.shafts.buffer.texture},aperture:{value:5.8},
      depth:{value:this.main.depthTexture},glow:{value:this.glow.texture},veil:{value:this.veil.texture},
      frustum:{value:new T.Vector2()},outputPixel:{value:new T.Vector2()},nearClip:{value:0},farClip:{value:0},focus:{value:0},club:{value:0}
    });
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.extract);
    this.quad.frustumCulled=false;
    this.scene.add(this.quad);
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
    target.setSize(Math.max(1,width>>1),Math.max(1,height>>1));
    const bg=rig.scene.background;
    rig.scene.background=this.black;
    renderer.setRenderTarget(target);
    renderer.render(rig.scene,m);
    renderer.setRenderTarget(null);
    rig.scene.background=bg;
    u.keyMatrix.value.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse);
    u.keyImage.value=target.texture;
    u.keySheen.value=Math.min(1,(9-distance)/2);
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
    renderer.setRenderTarget(null);
    uniforms.mirrorMatrix.value.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse);
    uniforms.mirror.value=target.texture;
    uniforms.reflecting.value=0;
    uniforms.reflectionStrength.value=1;
  }
  draw(renderer,rig,camera,focus,width,height,playing,cut,quality=1,aperture=5.8){
    // Sample small and medium stages above display resolution. Preserve
    // a fixed pixel grid so paused shots and fine wires stay still.
    const displayW=width,displayH=height;
    this.finish.uniforms.outputPixel.value.set(1/width,1/height);
    const scale=Math.max(1,Math.min(2,quality*2,Math.sqrt(6800000/(width*height))));
    width=Math.round(width*scale);height=Math.round(height*scale);
    rig.surfaces.uniforms.hdr.value=this.hdr.value;
    rig.setSecondary(true);
    try{
      rig.surfaces.shadowPass(renderer,rig.scene);
      if(rig.electronic || quality>.72)this.reflect(renderer,rig,camera,width,height);
      else rig.surfaces.uniforms.reflectionStrength.value=0;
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
    a.nearClip.value=camera.near;a.farClip.value=camera.far;
    renderer.setRenderTarget(this.main);
    // The mirror and software path retain the inexpensive beam quads.
    rig.beams.layers.set(4);
    try{
      renderer.render(rig.scene,camera);
      this.shafts.draw(renderer,rig,camera,displayW,displayH);
    }finally{rig.beams.layers.set(1);}
    this.previous.copy(this.current);
    this.lastRig=rig;this.lastCut=cut;
    this.flip=1-this.flip;
    this.highWidth=width;this.highHeight=height;
    resolved.setSize(displayW,displayH);
    this.image.setSize(displayW,displayH);

    const filter=(mat,source,dest,x,y)=>{
      this.quad.material=mat;
      mat.uniforms.source.value=source.texture;
      mat.uniforms.stepUV.value.set(x,y);
      renderer.setRenderTarget(dest);
      renderer.render(this.scene,this.camera);
    };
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
  }
}
