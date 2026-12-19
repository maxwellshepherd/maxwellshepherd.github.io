import * as T from '../vendor/three.module.min.js';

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
function field(name){
  if(!globalThis.DecompressionStream)return null;
  const key=name+'.ao';
  if(cache.has(key))return cache.get(key);
  const ready=fetch(new URL('./finishes/'+key,import.meta.url)).then(async r=>{
    if(!r.ok)throw Error(key);
    const stream=r.body.pipeThrough(new DecompressionStream('deflate'));
    const data=new Uint8Array(await new Response(stream).arrayBuffer());
    if(data.length!==256*88*208)throw Error(key);
    return data;
  }).catch(()=>{
    cache.delete(key);
    return null;
  });
  cache.set(key,ready);
  return ready;
}

export function finishes(electronic){
  const name=electronic?'rooftop':'hall';
  return Promise.all([image(name),image('polish'),field(name)]);
}

export function applyFinishes(uniforms,[studio,polish,data]){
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
