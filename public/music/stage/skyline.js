import * as T from '../vendor/three.module.min.js';
import {film} from './film.js';
import {randomSource} from './materials.js';

// The skyline lives beyond the playable deck. Render it into reflections
// and the environment probe, outside the stage's shadow frustum. A photograph
// of a real city takes its place as soon as it has loaded.
const facade=`
${film}
uniform float hdr,probeReady;
varying vec3 point,face,extent,world;
varying float tag;
float hash(vec2 p){
  vec3 b=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  b+=dot(b,b.yzx+33.33);
  return fract((b.x+b.y)*b.z);
}
float shellOf(float id){return hash(vec2(id,137.));}
void main(){
  // Interpolation leaves tiny errors that would scramble the hashes.
  float id=floor(tag+.5);
  // Use the same number of complete window bays on opposite walls.
  vec2 xy=vec2(dot(point.xz,abs(face.zx)),point.y);
  vec2 dims=vec2(dot(extent.xz,abs(face.zx)),extent.y);
  vec2 grid=max(vec2(1.),floor(dims*vec2(4.6+3.1*fract(id*.781),3.5+.9*shellOf(id))));
  vec2 uv=(xy/max(vec2(.001),dims)+.5)*grid;
  vec2 px=max(vec2(.001),fwidth(uv));
  vec2 at=fract(uv),cell=floor(uv);
  vec2 frame=.5-abs(at-.5);
  float shell=hash(vec2(id,137.));
  float floorLight=hash(vec2(cell.y,id));
  float room=hash(cell+id*17.);
  float office=hash(vec2(floor(cell.x*.25),cell.y)+id*8.);
  float inner=hash(cell+id*7.);
  vec2 cutoff=vec2(.097,.137+.116*shell);
  vec2 glass=smoothstep(cutoff-.5*px,cutoff+.5*px,frame);
  float clear=glass.x*glass.y*(1.-abs(face.y));
  // Whole floors and suites work late together. Some towers are nearly dark.
  float light=step(.6+.34*fract(id*.317),.2*room+.5*office+.4*floorLight+.06*shell);
  float tint=hash(vec2(cell.y*3.,id*2.));
  vec3 color=mix(vec3(.42,.6,.95),vec3(1.,.93,.8),inner);
  if(tint>.5)color=mix(vec3(1.,.47,.17),vec3(1.,.74,.45),room);
  float blinds=1.-.76*step(at.y,.61*fract(inner*93.));
  float rows=smoothstep(.35,.7,floorLight);
  vec3 pane=color*(.016+.02*room+light*blinds*(1.1+2.3*inner));
  // Narrow mullions and roof strips have analytic coverage. Fade the
  // random pattern before an entire window fits inside a single pixel.
  vec3 trim=mix(vec3(.03,.23,1.),vec3(.9,.019,.21),step(.57,shell));
  float cornice=1.-smoothstep(.022,.022+px.y*.12,.5*dims.y-point.y);
  float trimLight=step(.79,shell)*cornice*(1.-abs(face.y));
  float corner=1.-smoothstep(.027,.051+px.x*.085,.5*dims.x-abs(xy.x));
  trimLight+=step(.88,fract(shell*12.))*corner*(1.-abs(face.y));
  float layer=smoothstep(16.,39.,length(world.xz));
  float fog=clamp(.58-world.y*.049,0.,1.);
  vec3 base=mix(vec3(.002,.003,.012),vec3(.014,.016,.052),shell);
  base*=.42+.58*rows+.17*face.z;
  float roll=1.-smoothstep(.44,1.1,max(px.x,px.y));
  base+=mix(vec3(.021,.027,.055),pane*clear,roll)*(.19+.14*shell);
  base+=trim*trimLight*.38;
  // City air. Streets light it from below, and each block behind the
  // last is paler and holds less contrast.
  float near=smoothstep(-6.,6.,world.y);
  vec3 street=mix(vec3(.27,.115,.06),vec3(.12,.045,.13),.5+.5*sin(world.x*.21+1.));
  vec3 air=mix(street,vec3(.034,.033,.078),near);
  base=mix(base,air,clamp(.12+.62*layer+.3*fog,0.,.86));
  base*=.37+.19*smoothstep(4.,13.,abs(world.x));
  if(probeReady<.5)base=sqrt(base/(1.+base));
  else if(hdr<.5)base=develop(base);
  gl_FragColor=vec4(base,1.);
}`;

export function skyline(rig){
  const rand=randomSource(47),towers=[];
  for(const [radius,count] of [[18,47],[26,76],[37,107]]){
    for(let i=0;i<count;i++){
      const a=((i+rand()*.17)/(count-1)-.5)*4.61;
      const r=radius+rand()*3.4;
      const x=Math.sin(a)*r,z=-Math.cos(a)*r;
      const gap=Math.min(1,Math.abs(x)*.084);
      const h=(.58+rand()**2*8.42)*(.81+.19*gap)*(radius/19)+1.05;
      const w=.77+rand()*.94,d=.95+rand()*.79;
      const course=(bottom,top,width,depth)=>{
        const q=new T.Matrix4().makeRotationY(-a);
        q.scale(new T.Vector3(width,top-bottom,depth));
        q.setPosition(x,(top+bottom)/2,z);
        towers.push(q);
      };
      course(-10,h,w,d);
      if(rand()>.4){
        course(h,h+.33,w*.83,d*.83);
        course(h+.33,h+.48+rand()*.81,w*.42,d*.52);
      }
    }
  }
  const {hdr,probeReady}=rig.surfaces.uniforms;
  const material=new T.ShaderMaterial({
    uniforms:{hdr,probeReady},
    vertexShader:`
      varying vec3 point,face,extent,world;
      varying float tag;
      void main(){
        extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        point=position*extent;
        face=normal;
        tag=float(gl_InstanceID)+1.;
        world=(instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,fragmentShader:facade
  });
  const buildings=new T.InstancedMesh(new T.BoxGeometry(),material,towers.length);
  towers.forEach((m,i)=>buildings.setMatrixAt(i,m));
  buildings.layers.set(1);
  buildings.layers.enable(2);
  rig.scene.add(buildings);
  rig.skyline=buildings;
}
