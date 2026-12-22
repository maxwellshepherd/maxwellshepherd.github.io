import * as T from '../vendor/three.module.min.js';
import {film} from './film.js';

const pi=Math.PI;

// No city sky is black. Streets light the low cloud from below, brightest
// above the skyline, and torn gaps show the dark behind it. The top of the
// photograph and the dome above it share this, so they meet without a seam.
const overcast=`
  float lattice(vec2 p){
    vec3 b=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    b+=dot(b,b.yzx+33.33);
    return fract((b.x+b.y)*b.z);
  }
  float puff(vec2 p){
    vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
    return mix(mix(lattice(i),lattice(i+vec2(1.,0.)),f.x),mix(lattice(i+vec2(0.,1.)),lattice(i+1.),f.x),f.y);
  }
  vec3 overcast(vec3 p){
    vec3 d=normalize(p);
    vec2 q=d.xz/(max(0.,d.y)+.16)*1.5;
    q+=.5*vec2(puff(q*.9+3.),puff(q*.9+19.));
    float cloud=0.,share=.5;
    for(int i=0;i<4;i++){cloud+=share*puff(q);q=q*2.07+vec2(7.3,2.9);share*=.5;}
    cloud=smoothstep(.2,.82,cloud);
    float low=exp(-4.6*max(0.,d.y)),side=.5+.5*sin(atan(d.x,-d.z)*2.1+.6);
    vec3 lit=mix(vec3(.066,.044,.088),vec3(.082,.052,.056),side);
    return vec3(.0032,.0033,.0075)+lit*(.35+.65*cloud)*(.1+1.5*low);
  }`;
// The far bank of a river at night, on a wide curve behind the deck. Below
// the waterline the same picture returns as a dark, stretched reflection.
export function photographed(rig,photo){
  const map=new T.Texture(photo);
  map.wrapS=T.MirroredRepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;map.needsUpdate=true;
  const {hdr,probeReady,probeHdr}=rig.surfaces.uniforms;
  const radius=54,bottom=-26,top=39,shore=-4.5;
  const wall=new T.Mesh(new T.CylinderGeometry(radius,radius,top-bottom,72,1,true,pi*.36,pi*1.28),
    new T.ShaderMaterial({side:T.BackSide,uniforms:{map:{value:map},hdr,probeReady,probeHdr},
      vertexShader:'varying vec3 at;void main(){at=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`${film}${overcast}
      uniform sampler2D map;uniform float hdr,probeReady,probeHdr;varying vec3 at;
      void main(){
        float turn=atan(at.x,-at.z),y=at.y+${((top+bottom)/2-shore).toFixed(2)};
        float water=1.-step(0.,y);
        vec2 uv=vec2(.5+turn/2.8,abs(y)/36.9);
        // Ripples smear the lights of the far bank towards the viewer.
        uv.y=mix(uv.y,uv.y*1.7+.004*sin(y*31.+turn*90.),water);
        // The far bank lies well beyond the focus of any stage shot, so its
        // lights spread into small discs. Blurring the picture here, not in
        // the lens, leaves thin things in front of it clean.
        vec3 c=vec3(0.);
        for(int i=0;i<14;i++){
          float a=float(i)*2.399963,r=sqrt((float(i)+.5)/14.);
          vec3 s=texture2D(map,uv+r*vec2(cos(a)*.00066,sin(a)*.0027),.6+1.6*water).rgb;
          c+=s*s;
        }
        c=sqrt(c/14.);
        // The river opens a wide gap on either side of the tall towers, just
        // where the deck is lowest. Quieter blocks from the ends of the same
        // picture stand there instead.
        float gapL=smoothstep(.085,.115,uv.x)*(1.-smoothstep(.285,.325,uv.x));
        float gapR=smoothstep(.7,.725,uv.x)*(1.-smoothstep(.835,.86,uv.x));
        if(gapL+gapR>0.&&y<26.){
          vec2 near=gapL>0.?vec2(.852+1.12*abs(uv.x-.212),uv.y*.86):vec2(.85+(uv.x-.7)*.95,uv.y*.94);
          vec3 fill=vec3(0.);
          for(int i=0;i<9;i++){
            float a=float(i)*2.399963,r=sqrt((float(i)+.5)/9.);
            vec3 s=textureLod(map,near+r*vec2(cos(a)*.00066,sin(a)*.002),.7+1.6*water).rgb;
            fill+=s*s;
          }
          c=max(c,sqrt(fill/9.)*(gapL+gapR));
        }
        // Half a step of noise hides the 8-bit steps in a dark sky.
        c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
        c*=c*8.;
        float light=max(c.r,max(c.g,c.b));
        // Expose for the stage. The long exposure of the sky falls to dusk,
        // while signs and windows keep their punch.
        c*=mix(.13,.4,smoothstep(.12,1.1,light));
        c*=mix(vec3(.74,.78,1.12),vec3(1.),smoothstep(.1,.6,light));
        c*=mix(1.,.24*exp(y*.09),water)*(1.-.6*smoothstep(1.35,2.,abs(turn)));
        // The far bank is a kilometre away. Damp air over the river takes the
        // punch and the warmth out of its lights and lifts its blacks, most
        // of all near the water.
        float air=.2+.34*exp(-abs(y)*.11);
        c*=.62*mix(vec3(1.),vec3(.8,.86,1.12),air*1.4);
        c=c*(1.-.55*air)+vec3(.036,.025,.075)*air*exp(-abs(y)*.05)*(1.-.5*water);
        // Beyond the first row the city goes on, seen only as lit air.
        c+=mix(vec3(.05,.03,.062),vec3(.062,.036,.034),.5+.5*sin(turn*2.3+.7))*exp(-abs(y)*.16)*(1.-.6*water);
        float high=smoothstep(9.,34.,y);
        // The glow of the streets also hangs behind the towers themselves.
        if(water<.5){
          vec3 cloud=overcast(at+vec3(0.,${((top+bottom)/2).toFixed(2)},0.));
          c+=.3*cloud*(1.-high);
          c=mix(c,cloud,high*high*(3.-2.*high));
        }
        if(probeReady<.5){if(probeHdr<.5)c=sqrt(c/(1.+c));}
        else if(hdr<.5)c=develop(c);
        gl_FragColor=vec4(c,1.);
      }`}));
  wall.position.y=(top+bottom)/2;
  wall.layers.set(1);wall.layers.enable(2);
  wall.name='City';
  rig.scene.add(wall);
  const dome=new T.Mesh(new T.SphereGeometry(Math.hypot(radius,top),48,12,0,pi*2,0,Math.atan2(radius,top)),
    new T.ShaderMaterial({side:T.BackSide,uniforms:{hdr,probeReady,probeHdr},
      vertexShader:'varying vec3 at;void main(){at=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`${film}${overcast}
      uniform float hdr,probeReady,probeHdr;varying vec3 at;
      void main(){
        vec3 c=overcast(at);
        c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.0006;
        if(probeReady<.5){if(probeHdr<.5)c=sqrt(c/(1.+c));}
        else if(hdr<.5)c=develop(c);
        gl_FragColor=vec4(c,1.);
      }`}));
  dome.layers.set(1);dome.layers.enable(2);
  dome.name='Overcast';
  rig.scene.add(dome);
  if(rig.skyline)rig.skyline.visible=false;
  return {dispose(){map.dispose();wall.material.dispose();dome.material.dispose();dome.geometry.dispose();}};
}
