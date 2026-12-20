// The phosphor surface is a small linear intensity map. The screen mesh
// supplies the curvature, glass reflections, scale and optical falloff.
import * as T from '../vendor/three.module.min.js';
import {film} from './film.js';

const size=256;
export function trace(pixels,samples,rate,hz,seconds){
  // Keep the same phosphor decay at any frame rate, including slow frames.
  const fade=Math.exp(-seconds/.058);
  for(let i=0;i<pixels.length;i++)pixels[i]*=fade;
  if(!samples)return 0;
  let peak=0;
  for(let i=0;i<samples.length;i++)peak=Math.max(peak,Math.abs(samples[i]));
  if(peak<.00018)return 0;

  // Lock the sweep to a rising crossing near the newest complete cycles.
  // Prefer a strong crest on either side to reject small harmonic ripples.
  const period=Math.min(samples.length*.8,rate/Math.max(65,hz));
  const span=Math.min(period*3.8,samples.length*.67);
  const pre=Math.ceil(span*.5)+1;
  let best=-Infinity,centre=(samples.length-1)/2;
  const reach=Math.max(1,Math.round(.13*period));
  for(let i=samples.length-pre-1;i>=pre;i--){
    if(samples[i]<0||samples[i-1]>=0)continue;
    const score=samples[i+reach]-samples[i-reach];
    if(score<=best)continue;
    best=score;
    centre=i-samples[i]/(samples[i]-samples[i-1]);
  }
  const gain=69/Math.max(peak,.015),intensity=Math.min(1,peak*40);
  let prev;
  for(let x=0;x<size;x++){
    const sample=centre+span*(x/(size-1)-.5);
    const i=Math.floor(sample);
    const y=size*.5+gain*(samples[i]+(sample-i)*(samples[i+1]-samples[i]));
    const mid=(y+(prev??y))*.5;
    const lo=Math.min(mid,y),hi=Math.max(mid,y);
    // Cover each segment continuously, even the vertical edge of a saw.
    for(let j=Math.floor(lo)-10;j<=Math.ceil(hi)+10;j++){
      const d=Math.max(j-hi,lo-j,0),d2=d*d;
      const light=intensity*(210*Math.exp(-d2*.62)+43*Math.exp(-d2*.033));
      const a=j*size+x;
      pixels[a]=Math.max(pixels[a],light);
      if(x>0&&Math.abs(mid-y)>1){
        const k=Math.round(2*mid-j)*size+x-1;
        pixels[k]=Math.max(pixels[k],light);
      }
    }
    prev=y;
  }
  return intensity;
}

const glass=`
${film}
varying vec3 world,normalAt;
varying vec2 st;
uniform sampler2D persistence;
uniform vec3 tint;
uniform float hdr;
float axis(float x,float w){
  return 1.-smoothstep(0.,w,abs(x));
}
void main(){
  vec2 p=st*2.-1.;
  float r=length(p);
  vec2 pixel=max(fwidth(p),vec2(.0001));
  float width=max(pixel.x,pixel.y);
  vec3 eye=normalize(cameraPosition-world);
  vec3 n=normalize(normalAt);
  vec3 direction=reflect(-eye,n);
  vec2 marks=abs(fract(p*5.+.5)-.5)*.2;
  vec2 divisions=1.-smoothstep(vec2(0.),pixel+.002,marks);
  float grid=max(divisions.x,divisions.y);
  float major=max(axis(p.x,width+.004),axis(p.y,width+.004));
  float ticks=axis(fract(p.x*25.+.5)-.5,.05+width*18.)*axis(p.y,.041);
  float scale=.32*grid+.39*major+.38*ticks;
  vec3 c=vec3(.0007,.007,.015)+tint*(.01+.036*scale*(1.-smoothstep(.025,.086,width)));
  float value=texture2D(persistence,st).r;
  float zero=axis(p.y,.006+width);
  c+=tint*(value*3.9+.26*zero)+vec3(.78)*value*value;
  c*=1.-.83*smoothstep(.8,1.02,r);
  float shine=pow(1.-max(0.,dot(n,eye)),4.);
  float panel=axis(direction.y-.61+direction.x*.08,.17)*smoothstep(-.75,-.12,direction.x);
  float rim=axis(direction.x+.72,.074)*smoothstep(-.25,.31,direction.y);
  c+=vec3(.5,.8,1.)*(.026+shine*.55+.097*panel+.18*rim);
  gl_FragColor=vec4(hdr>.5?c:develop(c),1.);
}`;

export function oscilloscope(rig,hub){
  const pixels=new Uint8Array(size*size);
  const field=new T.DataTexture(pixels,size,size,T.RedFormat);
  field.generateMipmaps=true;
  field.minFilter=T.LinearMipmapLinearFilter;
  field.magFilter=T.LinearFilter;
  field.needsUpdate=true;
  const tint=new T.Color();
  const material=new T.ShaderMaterial({
    uniforms:{persistence:{value:field},tint:{value:tint},hdr:rig.surfaces.uniforms.hdr},
    vertexShader:`
      varying vec3 world,normalAt;
      varying vec2 st;
      void main(){
        st=position.xy/1.38+.5;
        normalAt=mat3(modelMatrix)*normal;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:glass
  });
  const radius=2.48;
  const cap=new T.SphereGeometry(radius,72,16,0,2*Math.PI,0,Math.asin(.69/radius));
  cap.rotateX(Math.PI/2);cap.translate(0,0,.49-radius);
  const screen=new T.Mesh(cap,material);
  screen.name='Lead oscilloscope';
  screen.layers.set(1);
  screen.matrixAutoUpdate=false;
  rig.scene.add(screen);
  let last,previous;
  return {
    update(engine,t,rate,hz,colour,still){
      const samples=still?null:engine?.waveform?.('lead');
      if(engine!==previous||t<last||still)pixels.fill(0);
      tint.setHex(colour);
      if(t!==last||engine!==previous||still){
        trace(pixels,samples,rate,hz,Math.max(0,t-(last??t)));
        field.needsUpdate=true;
      }
      previous=engine;last=t;
    },
    sync(){
      screen.matrix.copy(hub.matrixWorld);
      screen.matrixWorldNeedsUpdate=true;
    },
    dispose(){material.dispose();field.dispose();}
  };
}
