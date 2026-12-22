import * as T from '../vendor/three.module.min.js';
import {surfaces,veil,randomSource} from './materials.js';
import {energy,smooth} from './motion.js';

export const pi=Math.PI, tau=2*pi;
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
export const vec=(...a)=>new T.Vector3(...a);
export function group(parent,x=0,y=0,z=0){
  const node=new T.Group();
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}
export function moving(node){node.moving=true;return node;}

export function part(parent,shape,finish,x,y,z,w=1,h=1,d=1){
  const node=group(parent,x,y,z);
  node.scale.set(w,h,d);
  node.finish=finish;
  node.light=finish.light;
  node.shape=shape;
  return node;
}
export const box=(g,m,x,y,z,w,h,d)=>part(g,'box',m,x,y,z,w,h,d);
export const ball=(g,m,x,y,z,w,h=w,d=w)=>part(g,Math.max(w,h,d)<.042?'bead':'ball',m,x,y,z,w,h,d);
// A stage floor needs far more sides than a drum before it looks round.
export const drum=(g,m,x,y,z,r,h,rTop=r)=>part(g,(r<.033?'pin:':r>7?'disc:':'drum:')+(rTop/r).toFixed(3),m,x,y,z,r,h,r);
export const ring=(g,m,x,y,z,r,width)=>part(g,(r<.066?'band:':'ring:')+(width/r).toFixed(3),m,x,y,z,r,r,r);
export function hoop(...args){
  const o=ring(...args);o.rotation.x=pi*.5;return o;
}
const up=vec(0,1,0);
export function rod(g,m,a,b,r,tip=r){
  const delta=vec(...b).sub(vec(...a));
  const p=vec(...a).addScaledVector(delta,.5);
  const bar=drum(g,m,p.x,p.y,p.z,r,delta.length(),tip);
  bar.quaternion.setFromUnitVectors(up,delta.normalize());
  return bar;
}
// Align the long axis to two endpoints. Also used by the moving links
// between the key levers, fingertip carriages and bow drive.
const direction=vec();
export function between(o,a,b){
  direction.subVectors(b,a);
  o.position.lerpVectors(a,b,.5);
  o.scale.y=Math.max(.00001,direction.length());
  o.quaternion.setFromUnitVectors(up,direction.normalize());
}
export function wire(p,finish,a,b,gauge){
  const o=moving(part(p,'wire',finish,0,0,0,gauge,1,gauge));
  between(o,a,b);
  o.wave=new T.Vector4(1,0,0,.33);
  o.press=0;
  return o;
}
// A swept tube with closed ends. The bore can taper towards its tip.
export function bend(g,m,points,r,steps=20,tip=r){
  const key='bend:'+r+','+tip+':'+steps+':'+points.join(',');
  return part(g,key,m,0,0,0);
}
export function lathe(g,m,x,y,z,profile){
  return part(g,'profile:'+profile.join(','),m,x,y,z);
}
export function carve(g,m,x,y,z,shape,depth,bevel=.012,curves=8){
  const geo=new T.ExtrudeGeometry(shape,{depth,curveSegments:curves,bevelThickness:bevel,
    bevelSize:bevel,bevelSegments:2});
  return part(g,geo,m,x,y,z);
}

export function glow(g,hex,x,y,z,size,power=.55){
  return part(g,'halo',{hex,light:power},x,y,z,size,size,size);
}
export function beam(g,hex,x,y,z,w,h,a,power){
  const o=part(g,'beam',{hex,light:power},x,y,z,w,h,1);
  o.rotation.z=a;
  return o;
}
export function shade(g,x,y,z,w,d,power=.8){
  const o=part(g,'shade',{hex:0xffffff,light:power*.7},x,y+.008,z,w*.68,d*.68,1);
  o.rotation.x=-pi*.5;
  return o;
}

// A cable dropped across the floor. It wanders between its fixed points,
// and strips of cloth tape hold it down where people walk.
const barrel={hex:0x3c3c42,metal:.85,shine:.5,grain:0,light:0};
const pocket={hex:0x34343a,metal:.7,shine:.52,grain:0,light:0},screw={hex:0xb9b8b4,metal:.9,shine:.74,grain:0,light:0};
export function cable(g,m,tape,points,r=.014,strips=2){
  const rand=randomSource(Math.round(Math.abs(points[0][0]*97+points[0][1]*31))+3),path=[];
  for(let i=0;i<points.length-1;i++){
    const [x,z]=points[i],[u,w]=points[i+1],n=Math.max(2,Math.round(Math.hypot(u-x,w-z)/.55));
    for(let j=0;j<n;j++){
      const k=j/n,slack=j?.09:0;
      path.push([x+(u-x)*k+slack*(rand()-.5),r,z+(w-z)*k+slack*(rand()-.5)]);
    }
  }
  const [x,z]=points.at(-1);path.push([x,r,z]);
  bend(g,m,path,r,path.length*7);
  // Each end drops into a low floor box, or it would stop in mid-air.
  for(const [end,next] of [[path[0],path[1]],[path.at(-1),path.at(-2)]]){
    const plug=group(g,end[0],0,end[2]);
    plug.rotation.y=Math.atan2(end[0]-next[0],end[2]-next[2]);
    // A steel floor pocket, screwed down, with its lid propped open. The
    // cable ends in a ribbed boot and a turned metal connector.
    box(plug,pocket,0,.003,r*9,r*15,.006,r*13);
    box(plug,m,0,.0065,r*9.5,r*10,.002,r*8);
    for(const x of [-1,1])for(const z of [3.4,14.6])ball(plug,screw,x*r*6.6,.007,r*z,r*.42,r*.2,r*.42);
    const lid=group(plug,0,.008,r*14);lid.rotation.x=-1.15;
    box(lid,pocket,0,0,-r*3.9,r*10,.004,r*7.8);
    rod(plug,screw,[-r*4.6,.008,r*14],[r*4.6,.008,r*14],r*.32);
    rod(plug,barrel,[0,r*1.35,r*2.2],[0,r*1.2,r*8.2],r*1.3);
    rod(plug,m,[0,r*1.35,r*4.4],[0,r*1.3,r*5.2],r*1.42);
    rod(plug,m,[0,r,-r*3.6],[0,r*1.35,r*2.3],r*1.02,r*1.24);
    for(let i=0;i<4;i++)rod(plug,m,[0,r*(1.05+i*.07),r*(-2.6+i*1.2)],[0,r*(1.06+i*.07),r*(-2.1+i*1.2)],r*1.32);
  }
  for(let i=1;i<=strips;i++){
    const j=Math.max(1,Math.min(path.length-2,Math.round(i*path.length/(strips+1)))),a=path[j-1],b=path[j+1];
    const strip=group(g,path[j][0],0,path[j][2]);
    strip.rotation.y=Math.atan2(b[0]-a[0],b[2]-a[2])+.12*(rand()-.5);
    // The tape rides over the cable and lies flat on each side.
    ball(strip,tape,0,.002,0,r*2.3,r*1.95,.075);
    for(const s of [-1,1])box(strip,tape,s*(r*3.2),.0025,0,r*3.6,.003,.15);
  }
}

// Store the displacement from each sharp corner in units of the fillet
// radius. The vertex shader chooses that radius from the instance's real
// dimensions, so even a long narrow key has a round, unstretched edge.
function easedBox(){
  const geo=new T.BoxGeometry(1,1,1,3,3,3);
  const {position,normal}=geo.attributes, fillet=[];
  for(let i=0;i<position.count;i++){
    const p=vec().fromBufferAttribute(position,i);
    const corner=vec(Math.sign(p.x),Math.sign(p.y),Math.sign(p.z));
    const n=vec(Math.round(p.x*2),Math.round(p.y*2),Math.round(p.z*2)).normalize();
    position.setXYZ(i,corner.x*.5,corner.y*.5,corner.z*.5);
    normal.setXYZ(i,n.x,n.y,n.z);
    fillet.push(n.x-corner.x,n.y-corner.y,n.z-corner.z,.113);
  }
  geo.setAttribute('fillet',new T.Float32BufferAttribute(fillet,4));
  return geo;
}

function turnedCylinder(sides){
  const geo=new T.BufferGeometry(),pos=[],normals=[],fillet=[],indices=[];
  for(let j=0;j<=sides;j++){
    const x=Math.sin(j*tau/sides),z=Math.cos(j*tau/sides);
    for(const sign of [-1,1]){
      for(const k of (sign<0?[3,2,1,0]:[0,1,2,3])){
        const a=Math.min(k,2)*pi/4, c=Math.cos(a),s=sign*Math.sin(a);
        pos.push(k===3?0:x,.5*sign,k===3?0:z);
        normals.push(x*c,s,z*c);
        if(k===3)fillet.push(0,0,0,.084);
        else fillet.push(x*(c-1),s-sign,z*(c-1),.084);
      }
    }
    if(j<sides)for(let k=0;k<7;k++){
      const a=j*8+k;
      if(k!==0)indices.push(a,a+8,a+1);
      if(k!==6)indices.push(a+1,a+8,a+9);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setAttribute('fillet',new T.Float32BufferAttribute(fillet,4));
  geo.setIndex(indices);
  return geo;
}

function sweptTube(curve,steps,r,tip){
  const sides=Math.max(r,tip)>.04?18:10;
  const tube=new T.TubeGeometry(curve,steps,r,sides);
  const pos=Array.from(tube.attributes.position.array),normal=Array.from(tube.attributes.normal.array);
  const index=Array.from(tube.index.array),ring=sides+1;
  if(tip!==r)for(let j=0;j<=steps;j++){
    const c=curve.getPointAt(j/steps),s=1+(tip/r-1)*j/steps;
    for(let i=0;i<ring;i++){
      const k=(j*ring+i)*3;
      pos[k]=c.x+(pos[k]-c.x)*s;pos[k+1]=c.y+(pos[k+1]-c.y)*s;pos[k+2]=c.z+(pos[k+2]-c.z)*s;
    }
  }
  // Separate vertices keep the rim of each cap crisp.
  for(const end of [0,1]){
    const c=curve.getPointAt(end),d=curve.getTangentAt(end).multiplyScalar(end?1:-1);
    const from=end*steps*ring*3,base=pos.length/3;
    pos.push(c.x,c.y,c.z);normal.push(d.x,d.y,d.z);
    for(let i=0;i<ring;i++){
      pos.push(pos[from+i*3],pos[from+i*3+1],pos[from+i*3+2]);
      normal.push(d.x,d.y,d.z);
      if(i<sides)index.push(base,base+1+i+(end?0:1),base+1+i+(end?1:0));
    }
  }
  tube.dispose();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  geo.setIndex(index);
  return geo;
}

export function geometry(shape){
  if(typeof shape!=='string')return shape;
  const [kind,q,steps,coords]=shape.split(':');
  if(kind==='bend'){
    const pts=coords.split(',').map(Number),curve=[];
    for(let i=0;i<pts.length;i+=3)curve.push(vec(pts[i],pts[i+1],pts[i+2]));
    const [r,tip]=q.split(',').map(Number);
    return sweptTube(new T.CatmullRomCurve3(curve),+steps,r,tip);
  }
  if(kind==='profile'){
    const pts=q.split(',').map(Number),curve=[];
    for(let i=0;i<pts.length;i+=2)curve.push(new T.Vector2(pts[i],pts[i+1]));
    return new T.LatheGeometry(curve,64);
  }
  if(kind==='box')return easedBox();
  if(kind==='bead')return new T.SphereGeometry(1,12,8);
  if(kind==='pin')return +q===1?turnedCylinder(14):new T.CylinderGeometry(+q,1,1,14);
  if(kind==='band')return new T.TorusGeometry(1,+q,7,24);
  if(kind==='ball')return new T.SphereGeometry(1,20,13);
  if(kind==='wire')return new T.CylinderGeometry(1,1,1,7,32,true);
  if(kind==='drum')return +q===1?turnedCylinder(36):new T.CylinderGeometry(+q,1,1,40);
  if(kind==='disc')return turnedCylinder(216);
  if(kind==='ring')return new T.TorusGeometry(1,+q,9,+q<.0024?216:+q<.009?144:56);
  return new T.PlaneGeometry();
}

// Secondary passes cannot resolve tiny bevels. Keep the exact transforms
// and the same surface data, and tessellate their silhouettes more sparsely.
// Retain full geometry on the large stage rings and all vibrating wires.
function secondaryGeometry(shape,parts){
  if(typeof shape!=='string')return;
  const [kind,q]=shape.split(':');
  if(kind==='box')return new T.BoxGeometry();
  if(kind==='pin')return new T.CylinderGeometry(+q,1,1,9);
  if(kind==='bead')return new T.SphereGeometry(1,8,5);
  if(kind==='band')return new T.TorusGeometry(1,+q,5,17);
  if(kind!=='drum'&&kind!=='ring'&&kind!=='ball')return;
  const radius=parts.reduce((r,o)=>Math.max(r,o.scale.x,o.scale.z),0);
  if(kind==='ball')return new T.SphereGeometry(1,radius>.3?16:10,radius>.3?10:7);
  if(kind==='drum')return new T.CylinderGeometry(+q,1,1,radius>2?36:19);
  if(radius<2)return new T.TorusGeometry(1,+q,6,radius>.5?44:26);
}

function tint(o,batch,i){
  const {hex}=o.finish;
  const factor=batch.surface?1:o.light;
  batch.instanceColor.setXYZ(i,(hex>>>16)*factor/255,((hex>>8)&255)*factor/255,(hex&255)*factor/255);
}

// Keep the articulated hierarchy for animation and flatten it for the GPU.
// Fixed instances form a prefix that never needs uploading again.
function batchParts(shape,parts,material,surface){
  const geo=geometry(shape),count=parts.length;
  const batch=new T.InstancedMesh(geo,material,count);
  batch.frustumCulled=false;
  batch.surface=surface;
  batch.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
  const props=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  if(surface)geo.setAttribute('finish',props);
  const wave=shape==='wire'?new T.InstancedBufferAttribute(new Float32Array(count*4),4):null;
  const press=wave?new T.InstancedBufferAttribute(new Float32Array(count),1):null;
  if(wave){
    geo.setAttribute('wave',wave);
    geo.setAttribute('press',press);
  }
  parts.sort((a,b)=>a.dynamic-b.dynamic);
  const first=parts.findIndex(o=>o.dynamic);
  for(let i=0;i<count;i++){
    const o=parts[i],m=o.finish;
    props.setXYZW(i,m.metal,m.shine,m.grain,o.light);
    if(wave){o.wave.toArray(wave.array,i*4);press.setX(i,o.press);}
    tint(o,batch,i);
    batch.setMatrixAt(i,o.matrixWorld);
  }
  if(first>=0){
    const update=attr=>{
      attr.clearUpdateRanges();
      attr.addUpdateRange(first*attr.itemSize,(count-first)*attr.itemSize);
      attr.needsUpdate=true;
    };
    batch.sync=()=>{
      for(let i=first;i<count;i++){
        const o=parts[i];
        batch.setMatrixAt(i,o.matrixWorld);
        if(surface)props.setXYZW(i,o.finish.metal,o.finish.shine,o.finish.grain,o.light);
        if(wave){o.wave.toArray(wave.array,i*4);press.setX(i,o.press);}
        tint(o,batch,i);
      }
      update(batch.instanceMatrix);
      if(surface)update(props);
      if(wave){update(wave);update(press);}
      update(batch.instanceColor);
    };
  }
  return batch;
}

// The emitted light, illuminated surfaces and cone of suspended dust use
// the same four positions and intensities. Each pool is tied to a desk.
function spotlights(rig){
  const electronic=rig.electronic;
  const pools=rig.surfaces.uniforms.pools.value;
  const top=vec(),bottom=vec();
  const lamps=pools.map(()=>{
    const lamp=moving(beam(rig.root,0xffe3b3,0,0,0,5.2,1,0,0));
    lamp.name='Follow spot';
    return lamp;
  });
  return (t,reduced)=>{
    let cutoff=0;
    for(const p of pools)p.w=0;
    for(const desk of rig.shots.values()){
      if(!desk.notes.length||desk.name==='Laser array')continue;
      // A slower optical fade than the note attack keeps running
      // sixteenths from strobing, even on the electronic stage.
      let level=0;
      for(const n of desk.notes){
        const dt=t-n.t,tail=dt-n.dur;
        const lamp=n.dyn*smooth((dt+.085)/.208)*(1-smooth(tail/.56));
        const now=energy(n,t)*smooth(dt/.106);
        const v=Math.max(lamp*.91,now);
        level=Math.max(level,v*(n.primary?1.15:1));
      }
      if(level<=cutoff)continue;
      const weakest=pools.reduce((a,b)=>a.w<b.w?a:b);
      cutoff=Math.max(cutoff,weakest.w);
      weakest.set(...desk.position,level);
    }
    for(let i=0;i<pools.length;i++){
      const p=pools[i],lamp=lamps[i];
      // At the fourth/fifth voice boundary the pool fades to zero
      // before it can reappear at another desk.
      p.w*=smooth((p.w-cutoff)/.19);
      if(!p.w||reduced){lamp.light=0;continue;}
      top.set(.28*p.x,10.5,-3.8);
      bottom.set(p.x,p.y,p.z).sub(top).multiplyScalar(1.36).add(top);
      between(lamp,bottom,top);
      lamp.finish.hex=electronic?(p.x<0?0x65cbff:0xff66ac):0xffdea6;
      lamp.light=(electronic?.4:.213)*Math.min(1,p.w);
    }
  };
}

export class Rig {
  constructor(electronic){
    this.electronic=electronic;
    this.root=new T.Group();
    this.scene=new T.Scene();
    this.scene.background=new T.Color(electronic?0x060719:0x100c10);
    this.surfaces=surfaces(electronic);
    this.animate=[spotlights(this)];
    this.shots=new Map();
    this.tracks=new Map();
    this.movers=[];
    this.batches=[];
    this.secondary=[];
    this.shells=[];
    this.tubes=[];
    this.materials=['shade','beam','halo'].map(kind=>[kind,veil(kind,this.surfaces.uniforms.hdr)]);
  }
  // A desk is a set of related parts, such as the manuals of the organ.
  // The same map identifies the target of a directed camera shot.
  desk(name,position,width,angle,elevation,tracks){
    const shot={name,position,width,angle,elevation,tracks:tracks.split(' '),notes:[]};
    this.shots.set(name,shot);
    for(const track of shot.tracks)this.tracks.set(track,shot);
    return shot;
  }
  // Extra lens positions share a desk without becoming a second
  // destination for its score events or generating duplicate lights.
  detail(desk,name,position,width,angle,elevation){
    const view={name,position,width,angle,elevation,notes:[],tracks:desk.tracks};
    desk.detail=view;
    this.shots.set(name,view);
    return view;
  }
  build(renderer){
    // Capture the instruments at rest, with unused strikers retracted.
    for(const pose of this.animate)pose(0,0,true,null);
    this.root.updateMatrixWorld(true);
    this.scope?.sync();
    const lit=this.surfaces.uniforms;
    if(this.tubes.length>lit.tubes.value.length)throw Error('Too many neon rings');
    this.tubes.forEach(({node,y,radius,hex},i)=>{
      const at=node.localToWorld(vec(0,y,0)),hue=new T.Color(hex);
      lit.tubes.value[i].set(at.x,at.y,at.z,radius*node.getWorldScale(vec(1,1,1)).x);
      lit.tubeHue.value[i].set(hue.r,hue.g,hue.b);
    });
    const sets=new Map(),background=new Map(),veils=new Map(this.materials);
    this.root.traverse(o=>{
      o.dynamic=!!(o.moving||o.parent?.dynamic);
      if(o.moving&&!o.parent.dynamic)this.movers.push(o);
      if(!o.shape)return;
      // Shade the wide floor slabs, risers and walls last. Fragments
      // hidden behind the instruments can then fail the early depth test.
      const broad=o.shape==='box'||o.shape==='drum:1.000'||o.shape==='disc:1.000';
      const late=o.finish.grain===12||(broad&&!o.dynamic&&Math.max(o.scale.x,o.scale.y,o.scale.z)>7);
      const group=late?background:sets;
      if(!group.has(o.shape))group.set(o.shape,[]);
      group.get(o.shape).push(o);
    });
    for(const group of [sets,background])for(const [shape,parts] of group){
      const material=veils.get(shape);
      const batch=batchParts(shape,parts,material||this.surfaces.material,!material);
      if(shape==='beam')this.beams=batch;
      if(group===background)batch.renderOrder=1;
      if(this.keyShapes?.has(shape))batch.layers.enable(3);
      const proxy=secondaryGeometry(shape,parts);
      if(proxy){
        proxy.setAttribute('finish',batch.geometry.attributes.finish);
        this.secondary.push({batch,proxy,original:batch.geometry});
      }
      this.batches.push(batch);
      if(!material)this.scene.add(batch);
    }
    this.surfaces.bake(renderer,this.scene);
    for(const b of this.batches)if(!b.surface){b.layers.set(1);this.scene.add(b);}
    this.dust();
  }
  setSecondary(enabled){
    for(const {batch,proxy,original} of this.secondary)batch.geometry=enabled?proxy:original;
  }
  dust(){
    const rand=randomSource(), n=this.electronic?1570:810;
    const pos=new Float32Array(n*3),col=new Float32Array(n*3);
    for(let i=0;i<n;i++){
      pos.set([(rand()-.5)*34,rand()*16-1,rand()*16-10],i*3);
      const l=rand()**3;
      col.set(this.electronic?[l*.46,l*.68,l]:[l,l*.74,l*.3],i*3);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(pos,3));
    geo.setAttribute('color',new T.BufferAttribute(col,3));
    // A soft round grain. A plain point shows up as a square near the lens.
    const speck=new Uint8Array(16*16*4).fill(255);
    for(let i=0;i<256;i++){
      const r=Math.hypot(i%16-7.5,(i>>4)-7.5)/7.5;
      speck[i*4+3]=255*Math.max(0,1-r*r)**2;
    }
    const map=new T.DataTexture(speck,16,16);
    map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
    const mat=new T.PointsMaterial({map,size:.052,vertexColors:true,transparent:true,
      opacity:.58,blending:T.AdditiveBlending,depthWrite:false});
    this.particles=new T.Points(geo,mat);
    this.particles.layers.set(1);
    this.scene.add(this.particles);
  }
  perform(source,time,reduced){
    for(const desk of this.shots.values())desk.notes.length=0;
    for(const list of [source?.notes,source?.effects]){
      if(list)for(const note of list){
        const desk=this.tracks.get(note.track);
        if(!desk||note.dur<=0||time<note.t-(desk.lead??.65)||
          time>note.t+note.dur+Math.max(.85,note.envelope?.release||0))continue;
        desk.notes.push(note);
      }
    }
    const elapsed=source?Math.max(0,time-source.origin):0;
    this.lightTime=reduced?0:elapsed;
    for(const fn of this.animate)fn(time,elapsed,reduced,source);
    for(const node of this.movers)node.updateMatrixWorld(true);
    this.scope?.sync();
    for(const b of this.batches)b.sync?.();
    if(!reduced){
      this.particles.rotation.y=elapsed*.009;
      this.particles.position.y=.5*Math.sin(elapsed*.29);
    }
  }
  dispose(){
    this.scene.traverse(node=>node.geometry?.dispose());
    for(const {proxy} of this.secondary)proxy.dispose();
    this.particles?.material.map.dispose();
    this.particles?.material.dispose();
    this.skyline?.material.dispose();
    this.skyline?.dispose();
    this.scope?.dispose();
    for(const [,mat] of this.materials)mat.dispose();
    this.surfaces.dispose();
    for(const b of this.batches)b.dispose();
  }
}
