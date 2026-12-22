import * as T from '../vendor/three.module.min.js';

// Light scattered by haze within each tapered beam. Draw only the back
// faces of a bounding cone. Integrating in camera space keeps a shaft
// round even when a camera sweeps across it or moves inside the volume.
const vertexShader=`
varying vec3 exitPoint,emitter,axis,tint;
varying vec2 extent;
void main(){
  vec3 up=instanceMatrix[1].xyz;
  extent=vec2(length(instanceMatrix[0].xyz),length(up));
  tint=instanceColor;
  if(max(tint.r,max(tint.g,tint.b))<.001){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  axis=mat3(viewMatrix)*(-up/extent.y);
  emitter=(viewMatrix*vec4(instanceMatrix[3].xyz+.5*up,1.)).xyz;
  vec3 side=mat3(viewMatrix)*instanceMatrix[0].xyz;
  exitPoint=emitter+axis*(.5-position.y)*extent.y+side*position.x+cross(side,axis)*(-position.z);
  gl_Position=projectionMatrix*vec4(exitPoint,1.);
}`;
const fragmentShader=`
varying vec3 exitPoint,emitter,axis,tint;
varying vec2 extent;
uniform sampler2D depth;
uniform vec2 pixel,clipRange;
uniform float time;
void main(){
  vec3 v=normalize(exitPoint);
  float len=extent.y,w=extent.x;
  float z=textureLod(depth,gl_FragCoord.xy*pixel,0.).r;
  float stop=clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x))/(-v.z);
  float cosine=dot(axis,v);
  float along=-dot(axis,emitter);
  float startRadius=w*.128,slope=w*.41/len;
  // Intersect the view ray with the infinite cone and both end caps.
  // The opaque depth buffer supplies a third clipping plane.
  vec3 delta=-emitter-along*axis,d=v-cosine*axis;
  float r=startRadius+slope*along,k=slope*cosine;
  float a=dot(d,d)-k*k,b=dot(d,delta)-r*k,c=dot(delta,delta)-r*r;
  float disc=b*b-a*c;
  if(disc<=0.)discard;
  float root=sqrt(disc);
  float inv=1./(abs(cosine)<.000001?.000001:cosine);
  vec2 caps=(vec2(0.,len)-along)*inv;
  float lo=max(0.,min(caps.x,caps.y)),hi=min(stop,max(caps.x,caps.y));
  if(a>.000001){
    lo=max(lo,(-b-root)/a);
    hi=min(hi,(-b+root)/a);
  }else{
    // Looking nearly straight down the light, only one root lies on
    // the forward cone. Use its rationalized form near a = 0.
    if(cosine>0.)lo=max(lo,c/(-b+root));
    else hi=min(hi,c/(-b-root));
  }
  if(hi<=lo)discard;
  float stepSize=(hi-lo)/8.;
  float total=0.;
  for(int i=0;i<8;i++){
    float t=lo+stepSize*(float(i)+.5);
    float u=clamp((along+cosine*t)/len,0.,1.);
    vec3 p=delta+d*t;
    float radius=w*(.128+.41*u);
    float radial=dot(p,p)/(radius*radius);
    float core=exp(-6.7*radial)-.00123;
    total+=max(0.,core)*(.128*w/radius)*(1.-smoothstep(.69,1.,u));
  }
  float brightness=total*stepSize/(.089*w);
  float mid=clamp((along+cosine*(lo+hi)*.5)/len,0.,1.);
  float haze=.94+.061*sin(time*.53+mid*23.)+.034*sin(time*.37-mid*49.);
  // A laser is far thinner than a stage light, so it shows every wisp of
  // smoke it passes through and dies away where the air is clear.
  float thin=1.-smoothstep(.3,.8,w);
  float wisp=.5+.27*sin(mid*17.-time*.31+axis.x*9.)+.17*sin(mid*41.+time*.43)+.13*sin(mid*97.-time*.9);
  haze*=mix(1.,(.35+1.3*wisp*wisp)*(1.25-.95*mid),thin);
  float power=max(tint.x,max(tint.y,tint.z));
  vec3 light=tint*tint*(.106/power+.51);
  gl_FragColor=vec4(light*haze*min(1.5,brightness)*(.91-.44*mid),1.);
}`;

// The beam pass is independent of supersampling. Thin lasers use display
// resolution, the broad concert shafts can be reconstructed at half size.
export class Shafts {
  constructor(depth,type){
    this.buffer=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
    this.proxy=new T.CylinderGeometry(.14,.57,1,12);
    this.material=new T.ShaderMaterial({vertexShader,fragmentShader,
      uniforms:{depth:{value:depth},pixel:{value:new T.Vector2()},clipRange:{value:new T.Vector2()},time:{value:0}},
      side:T.BackSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false});
    this.black=new T.Color(0);
  }
  draw(renderer,rig,camera,width,height){
    const {beams,scene}=rig;
    const {geometry,material}=beams,mask=camera.layers.mask,bg=scene.background;
    const u=this.material.uniforms;
    if(!rig.electronic){
      width=Math.max(1,width>>1);height=Math.max(1,height>>1);
    }
    u.pixel.value.set(1/width,1/height);
    u.clipRange.value.set(camera.near,camera.far);
    u.time.value=rig.lightTime;
    this.buffer.setSize(width,height);
    try{
      beams.geometry=this.proxy;beams.material=this.material;
      camera.layers.set(4);scene.background=this.black;
      renderer.setRenderTarget(this.buffer);
      renderer.render(scene,camera);
    }finally{
      beams.geometry=geometry;beams.material=material;
      camera.layers.mask=mask;scene.background=bg;
    }
  }
}
