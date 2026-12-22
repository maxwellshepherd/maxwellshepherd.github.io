import * as T from '../vendor/three.module.min.js';
import {photographed} from './cityscape.js';

// Cache decoded images across changes of stage. Textures belong to the
// current rig and release their GPU memory when that rig is discarded.
const cache=new Map();
function image(name){
  if(cache.has(name))return cache.get(name);
  const img=new Image();
  img.src=new URL('./finishes/'+name+'.webp',import.meta.url).href;
  const ready=img.decode().then(()=>img).catch(()=>{
    cache.delete(name);
    return null; // The procedural materials also work without local images.
  });
  cache.set(name,ready);
  return ready;
}

// Visibility in a 256 x 88 x 208 world-space grid, from bake-light.mjs.
// On older browsers the real-time shadows and contact filter suffice.
function field(key,size){
  if(!globalThis.DecompressionStream)return null;
  if(cache.has(key))return cache.get(key);
  const ready=fetch(new URL('./finishes/'+key,import.meta.url)).then(async r=>{
    if(!r.ok)throw Error(key);
    const stream=r.body.pipeThrough(new DecompressionStream('deflate'));
    const data=new Uint8Array(await new Response(stream).arrayBuffer());
    if(data.length!==size)throw Error(key);
    return data;
  }).catch(()=>{
    cache.delete(key);
    return null;
  });
  cache.set(key,ready);
  return ready;
}

// Four photographed woods arrive stacked in one grey picture. Move each to
// its own channel, so a single lookup can choose between them.
let planks;
function unstack(img){
  if(!img)return null;
  if(planks)return planks;
  const w=img.naturalWidth,h=img.naturalHeight/4,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d',{willReadFrequently:true}),data=new Uint8Array(w*h*4);
  for(let k=0;k<4;k++){
    c.drawImage(img,0,-k*h);
    const from=c.getImageData(0,0,w,h).data;
    for(let i=0;i<w*h;i++)data[i*4+k]=from[i*4];
  }
  return planks={data,w,h};
}

export function finishes(electronic){
  const name=electronic?'rooftop':'hall';
  const shared=[image(name),image('polish'),field(name+'.ao',256*88*208),field(name+'.gi',84*48*78*12)];
  // Only the hall has timber to grain and an audience to reflect.
  return Promise.all(electronic?[...shared,image('skyline')]:[...shared,image('woods').then(unstack),image('auditorium')]);
}

// Three stacked volumes of 84 x 48 x 78 probes from bake-bounce.mjs, one
// for each colour. The file keeps the four channels in separate planes.
function bounceTexture(planes){
  const n=planes.length/4,data=new Uint8Array(planes.length);
  for(let e=0;e<4;e++)for(let i=0,p=e*n;i<n;i++)data[i*4+e]=planes[p+i];
  const t=new T.Data3DTexture(data,84,48,234);
  t.minFilter=t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}

// The empty seats behind the camera. Only reflections ever see them.
function auditorium(uniforms,scene,photo){
  const map=new T.Texture(photo);
  map.generateMipmaps=false;map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  const house=new T.Mesh(new T.SphereGeometry(34,48,24),new T.ShaderMaterial({
    side:T.BackSide,uniforms:{map:{value:map},probeHdr:uniforms.probeHdr},
    vertexShader:'varying vec3 at;void main(){at=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D map;uniform float probeHdr;varying vec3 at;
    void main(){
      vec3 d=normalize(at);
      if(d.z<.12)discard;
      vec3 c=texture2D(map,vec2(.5+atan(-d.x,d.z)/6.2831853,.5+asin(d.y)/3.14159265)).rgb;
      // The house lights are down. Lamps still stand out against the dark.
      c*=c*8.;
      c*=(.1+.12*smoothstep(1.,4.,max(c.r,c.g)))*smoothstep(.12,.4,d.z);
      if(probeHdr<.5)c=sqrt(c/(1.+c));
      gl_FragColor=vec4(c,1.);
    }`}));
  house.position.set(0,3.8,0);
  house.layers.set(2);
  house.name='Auditorium';
  scene.add(house);
  return {dispose(){map.dispose();house.material.dispose();}};
}

export function applyFinishes(rig,[studio,polish,data,bounce,...own]){
  const {uniforms}=rig.surfaces,[woods,photo]=rig.electronic?[null,own[0]]:own;
  if(photo)uniforms.surroundings={value:rig.electronic?photographed(rig,photo):auditorium(uniforms,rig.scene,photo)};
  if(woods){
    const map=new T.DataTexture(woods.data,woods.w,woods.h);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
    map.anisotropy=8;map.needsUpdate=true;
    uniforms.woods.value=map;uniforms.photos.value=1;
  }
  if(bounce){
    uniforms.bounce.value=bounceTexture(bounce);
    uniforms.bounced.value=1;
  }
  if(data){
    const ao=new T.Data3DTexture(data,256,88,208);
    ao.format=T.RedFormat;
    ao.minFilter=ao.magFilter=T.LinearFilter;
    ao.needsUpdate=true;
    uniforms.visibility.value=ao;
    uniforms.maps.value.z=1;
  }
  if(studio){
    const light=new T.Texture(studio);
    light.flipY=false;
    light.generateMipmaps=false;
    light.minFilter=light.magFilter=T.LinearFilter;
    light.needsUpdate=true;
    uniforms.sidelights.value=light;
    uniforms.maps.value.x=1;
  }
  if(polish){
    const finish=new T.Texture(polish);
    finish.flipY=false;
    finish.wrapS=finish.wrapT=T.RepeatWrapping;
    finish.anisotropy=4;
    finish.needsUpdate=true;
    uniforms.polish.value=finish;
    uniforms.maps.value.y=1;
  }
}

// The bake stores six GGX convolutions at 0.15 intervals of perceptual
// roughness and one diffuse convolution. Each band has a four-pixel
// gutter to wrap longitude and clamp latitude at bilinear sample points.
export const lighting=`
uniform vec3 maps;
uniform highp sampler3D visibility;
float stageVisibility(vec3 point,vec3 n){
  if(maps.z<.5)return 1.;
  vec3 uv=(point+n*.121-vec3(-11.,-.172,-9.))/vec3(22.,7.5625,17.875);
  float occ=textureLod(visibility,uv,0.).r;
  float edge=max(abs(uv.x-.5),abs(uv.z-.5));
  return 1.-smoothstep(.037,.65,occ)*.88*(1.-smoothstep(.465,.51,edge));
}
uniform highp sampler3D bounce;
uniform float bounced;
// Mean radiance in x, and its direction with a length from 0 to 1.
vec4 probeLight(vec3 point,float channel){
  vec3 uv=(point-vec3(-12.6,-1.2,-10.2))/vec3(25.2,14.4,23.4);
  uv.z=(clamp(uv.z,.5/78.,77.5/78.)+channel)/3.;
  vec4 c=textureLod(bounce,uv,0.);
  return vec4(4.*c.x*c.x,c.yzw*2.-1.);
}
// Irradiance over pi. This lobe stays positive and can be much narrower
// than the usual linear reconstruction when one lamp dominates.
float lobe(vec4 probe,vec3 n){
  float r=min(.995,length(probe.yzw));
  if(r<.004)return probe.x;
  float q=.5+.5*dot(probe.yzw,n)/r,p=1.+2.*r,a=(1.-r)/(1.+r);
  return probe.x*(a+(1.-a)*(p+1.)*pow(max(q,.0001),p));
}
vec3 bouncedLight(vec3 point,vec3 n,out vec3 lead,out vec3 strength){
  lead=strength=vec3(0.);
  if(bounced<.5)return vec3(.23,.21,.21)*(.7+.3*n.y);
  vec4 r=probeLight(point,0.),g=probeLight(point,1.),b=probeLight(point,2.);
  vec3 mean=vec3(r.x,g.x,b.x);
  vec3 sum=r.yzw*r.x+g.yzw*g.x*1.6+b.yzw*b.x*.4;
  float power=r.x+1.6*g.x+.4*b.x,focus=length(sum)/max(.00001,power);
  if(focus>.02){lead=normalize(sum);strength=mean*4.*focus*focus;}
  return vec3(lobe(r,n),lobe(g,n),lobe(b,n));
}
// How much light arrives from the reflected direction here, compared with
// the point in the middle of the stage where the room was photographed.
float reflectedShare(vec3 point,vec3 r){
  if(bounced<.5)return .8;
  float here=lobe(probeLight(point,1.),r),there=lobe(probeLight(vec3(0.,3.8,.28),1.),r);
  return clamp((here+.004)/(there+.004),.06,1.7);
}
uniform sampler2D sidelights,polish;
vec2 panorama(vec3 r){
  return vec2(.5+atan(r.x,r.z+.000001)*.15915494,acos(clamp(r.y,-1.,1.))*.31830989);
}
vec3 decodeBand(vec2 uv,float band){
  float w=1024.*exp2(-band);
  vec2 st=vec2(4.,1028.-w+8.*band)+uv*vec2(w,.5*w);
  vec3 c=2.*textureLod(sidelights,st/vec2(1032.,1072.),0.).rgb;
  return c*c*c*c;
}
vec3 reflectedLight(vec3 r,float rough){
  vec2 uv=panorama(r);
  float level=clamp((rough-.05)/.15,0.,5.);
  float a=floor(level);
  return mix(decodeBand(uv,a),decodeBand(uv,min(5.,a+1.)),level-a);
}
// Integrated visibility and Fresnel for a GGX lobe (split-sum approximation).
vec3 environmentBRDF(vec3 f0,float roughness,float nv){
  vec4 r=roughness*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
  float a004=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;
  vec2 ab=vec2(-1.04,1.04)*a004+r.zw;
  return max(vec3(0.),f0*ab.x+ab.y);
}
`;
