import {clamp} from './rig.js';
import {profiles} from '../synth-palette.js';

const hero={name:'Full stage',width:23.5,position:[0,3.3,0],angle:0,elevation:.035};
// Stand just in front of the stage with a wide lens, eyes a little above the
// floor. Seen from higher up or further back, it looks like a model on a table.
const lenses={wide:56,close:31};
const picked=n=>n.track==='pluck'&&(n.patch==='wire'||n.patch==='mute');
const priority=new Set(['lead','chop','pluck','piano_mel','harp','vln_solo','vc_solo']);
const layers=new Set(['reverse','harmony','descant','double','halo','bass','reese','pulse','bloom']);
const fills=new Set(['timp_roll','cym_roll','rise','spark','glock','marimba','crash']);

// Close lenses are placed relative to the front player of each desk.
// These are separate from the section angles exposed in the camera menu.
export const details={
  'Violins':[-3.72,2.05,2.64,1.8,.2,.2],
  'Violas':[-4.49,2.74,-.8,2.3,.5,.26],
  'Cellos':[3.5,1.72,3.25,3.4,-.44,.22],
  'Double basses':[3.7,2.75,-1.8,4.9,-.2,.41],
  'Clarinets':[-.37,2.49,-1.55,2.12,.36,.32],
  'Oboe':[.647,2.46,-1.409,1.64,.33,.29],
  'Flutes':[-1.595,2.73,-1.403,2.15,.68,.4],
  'Bassoons':[1.67,2.46,-1.397,2.57,-.25,.1],
  'Horns':[-4.99,3.43,-3.77,2.36,-.31,.31],
  'Trumpets':[.675,3.404,-3.96,1.91,0,.32],
  'Trombones':[1.562,3.46,-3.644,2.84,.15,.47],
  'Tuba':[4.75,3.55,-3.76,2.96,.08,.3],
  'Pipe organ':[0,3.183,-5.39,4.04,-.178,.64],
  'Timpani':[6.9,1.6,2.2,4.3,-.3,.55],
  'Grand piano':[-.47,1.74,4.55,3.41,-.713,.34],
  'Concert harp':[-7.64,2.63,1.47,3.46,.94,.179],
  'Orbital lead':[0,4.06,-4.04,5.26,-.17,.21],
  'Bass synth':[-2.75,1.56,.84,2.53,-.165,.79],
  'Reese rotors':[2.78,1.51,.69,2.39,-.7,.27],
  'Reverse tape':[-4.238,3.509,-2.14,2.81,.69,.215],
  'Vocoder':[4.24,3.48,-2.13,2.85,-.61,.22],
  'Harmony harp':[-4.91,2.11,-.49,2.84,.16,.43],
  'Octave bellows':[4.91,2.04,-.49,2.96,-.06,.42],
  'Pulse drums':[-6.73,1.84,2.36,4,.97,.382],
  'Bass drivers':[0,1.67,.62,4.17,-.695,.147],
  'Crystal keys':[0,1.23,4.87,5.2,.435,.51]
};
function detailPose(shot,source,t,visits){
  if(shot.detail&&visits%3===1){
    if(!shot.courses)return shot.detail;
    // Low basses sit tight against the lid hinge. Stay with the keyboard
    // when the action would be hidden, or the phrase spans both banks.
    const line=source.notes.filter(n=>n.t>=t-.06&&n.t<t+2.9&&shot.tracks.includes(n.track));
    const pitches=line.map(n=>n.pitch),lo=Math.min(...pitches),hi=Math.max(...pitches);
    if(lo>=51&&hi<=108&&hi-lo<=18&&line.length>=2){
      const first=shot.courses[lo-21].target,last=shot.courses[hi-21].target;
      return {...shot.detail,position:first.map((v,i)=>(v+last[i])*.5),
        width:clamp(.48+.024*(hi-lo),.55,.79)};
    }
  }
  // Use the real bar positions. Raised accidentals share the horizontal
  // spacing of the lower row, and the two keyboards have different ranges.
  if(shot.bars){
    const {keys,dir}=shot.bars;
    let low=Infinity,high=-Infinity;
    for(const n of source.notes){
      if(n.t<t-.18||n.t>t+3.68||!shot.tracks.includes(n.track))continue;
      const bar=keys.get(n.pitch);
      if(!bar)continue;
      low=Math.min(low,bar.x);
      high=Math.max(high,bar.x);
    }
    if(low>high)return null;
    const [x,y,z]=shot.position,dx=.5*(low+high);
    return {position:[x+Math.cos(dir)*dx,y,z-Math.sin(dir)*dx],
      width:clamp(2.57+high-low,2.69,shot.width),angle:dir+.32,elevation:.76};
  }
  const frame=details[shot.name];
  if(!frame)return null;
  let [x,y,z,width,angle,elevation]=frame;
  // Frame the actual register of an upcoming arpeggio or glissando.
  if(['Crystal keys','Grand piano','Concert harp'].includes(shot.name)){
    const chord=source.notes.filter(n=>n.t>=t-.18&&n.t<t+2.6&&shot.tracks.includes(n.track));
    if(chord.length){
      const pitches=chord.map(n=>n.pitch),lo=Math.min(...pitches),hi=Math.max(...pitches);
      const pitch=.5*(lo+hi);
      if(shot.name==='Concert harp'){
        const u=(pitch-36)/60,dx=-1.012+2.129*u;
        x=-7.78+Math.cos(.49)*dx;z=1.42-Math.sin(.49)*dx;
        y=1.64+1.92*u;width=clamp(1.63+.055*(hi-lo),2.17,4.35);
      }else if(shot.name==='Crystal keys'){
        const a=(pitch-68)*.046;
        x=5.64*Math.sin(a);z=-.67+5.64*Math.cos(a);
        angle=a+.35;
        if(chord.some(picked)){
          elevation=.66;y=1.01;
          width=clamp(1.55+.27*(hi-lo),2.91,6.8);
        }else if(chord.some(n=>['wood','glass','chime','bell','rubber'].includes(n.patch))){
          y=1.77;elevation=.527;
          width=clamp(3.17+.262*(hi-lo),5.22,9.47);
        }else{
          y=1.12;elevation=.613;
          width=clamp(1.89+.26*(hi-lo),3.51,8.2);
        }
      }else{
        const dx=(pitch-64)*.0344;
        x+=dx*Math.cos(.32);z+=dx*Math.sin(.32);
        width=clamp(1.11+.047*(hi-lo),1.57,3.49);
      }
    }
  }
  return {position:[x,y,z],width,angle,elevation};
}

// A glissando or a drum fill can fit entirely between two normal cuts.
// Give a short run its own insert and cut back on the resolving downbeat.
function flourish(source,t,until,electronic){
  const hits=[];
  for(const n of source.notes){
    if(n.t<t-.07||n.t>=until||!n.dur)continue;
    if(electronic?n.track==='tom'||n.track==='clap':n.track==='harp')hits.push(n);
  }
  const count=electronic?4:6;
  if(hits.length<count)return null;
  hits.sort((a,b)=>a.t-b.t);
  for(let j=count-1;j<hits.length;j++){
    if(hits[j].t-hits[j-count+1].t<1.08)return hits[j].track;
  }
  return null;
}

// Look just inside the live audio horizon. A chord contributes less than
// several distinct attacks, and a solo line gets precedence over a pad.
export function chooseShot(rig,source,t,previous,penultimate,visits){
  const weights=new Map();
  for(const list of [source.notes,source.effects])for(const n of list){
    const desk=rig.tracks.get(n.track);
    if(!desk||n.t>t+3.68||n.t+n.dur<t+.01||!n.dur)continue;
    const wait=Math.max(0,n.t-t);
    const importance=n.primary?(rig.electronic?3.5:5):priority.has(n.track)?3:fills.has(n.track)?4:
      rig.electronic&&layers.has(n.track)?2.73:1;
    const remaining=n.t+n.dur-t-wait;
    const score=importance*(.52+n.dyn)*(.89+Math.min(.82,remaining))*(1-wait*.237)
      *(n.t<t-.05?Math.min(1,remaining):1);
    const item=weights.get(desk)||{peak:0,hits:0,last:-Infinity};
    item.peak=Math.max(score,item.peak);
    if(n.t-item.last>.06){item.hits+=1;item.last=n.t;}
    weights.set(desk,item);
  }
  let best=hero,max=0;
  for(const [shot,w] of weights){
    if(shot===previous)continue;
    // Give an unfeatured backing line its own shot when it enters.
    const count=rig.electronic?visits?.get(shot)||0:0;
    const score=w.peak*(1+Math.min(w.hits,8)*.17)*(shot===penultimate?.59:1)/(1+.68*count);
    if(score>max){max=score;best=shot;}
  }
  return best;
}

export class Director {
  constructor(camera,rig){
    this.camera=camera;
    this.rig=rig;
    this.shot=hero;
    this.mode='auto';
    this.reset();
  }
  reset(){
    this.index=0;
    this.close=null;
    this.visits=new Map();
    this.bar=null;
    this.prev=null;
    this.insert=false;
    this.start=0;
    this.manual=null;
    if(this.mode==='auto')this.shot=hero;
  }
  select(mode,source){
    this.mode=mode;
    this.manual=null;
    this.shot=this.rig.shots.get(mode)||hero;
    this.reset();
    if(mode==='auto'&&source)this.start=source.now-source.origin;
  }
  cut(source,force=false,t=source.now){
    const i=source.infos?.find(info=>info.t0<=t+.06&&t+.06<info.t1)||source.current;
    if(!i)return;
    const elapsed=Math.max(0,t-source.origin);
    const k=i.barTimes.findLastIndex(b=>b<=t+.06);
    const bar=i.barTimes[k];
    let feature;
    if(!force){
      if(bar===undefined||this.bar===bar)return;
      this.bar=bar;
      const track=flourish(source,t,i.barTimes[k+1]??t,i.electronic);
      feature=this.rig.tracks.get(track);
      if(feature===this.shot)return;
      if(!feature&&!this.insert&&elapsed-this.start<(i.electronic?3.39:4.39))return;
    }
    const section=bar===i.barTimes[0] && i.sectionBar===0;
    const reveal=section&&['arrival','chorus','drop','build'].includes(i.section);
    let next=feature||chooseShot(this.rig,source,t,this.shot,this.prev,this.visits);
    if(!feature&&!this.insert&&!force&&(this.index%4===3||reveal)&&this.shot!==hero)next=hero;
    if(next===hero&&this.shot===hero){
      if(!force)return;
      next=this.rig.shots.values().next().value;
    }
    this.prev=this.shot;
    this.insert=!!feature;
    this.shot=next;
    const visits=this.visits.get(next)||0;
    this.visits.set(next,visits+1);
    const solo=source.notes.some(n=>n.t<t+1.8&&n.t+n.dur>t&&next.tracks?.includes(n.track)
      &&(n.track.endsWith('_solo')||n.track.endsWith('_pizz')||picked(n)));
    const close=feature||solo||next.bars||visits%2===1||this.index%4===1||next.detail&&visits%3===1;
    this.close=close?detailPose(next,source,t,visits):null;
    this.start=elapsed;
    this.bar=bar;
    this.index++;
  }
  caption(source){
    if(this.manual)return 'Free orbit';
    const {name,tracks}=this.shot;
    if(!tracks||this.mode!=='auto'||!this.rig.electronic)return name;
    const track=tracks[0];
    const patch=source?.current?.voices?.[track];
    if(track==='pluck'||track==='pad')return profiles[patch]?.name??name;
    if(track==='lead'){
      const note=source.notes.findLast(n=>n.track==='lead'&&n.t<=source.now);
      return {voice:'Vocal lead',saw:'Saw lead',mallet:'Mallet lead',pulse:'Pulse lead'}[note?.sound]??name;
    }
    return name;
  }
  pose(source,reduced,time=source?.now){
    if(this.manual)return this.manual;
    const auto=this.mode==='auto'&&!reduced;
    if(auto&&source)this.cut(source,false,time);
    const close=auto&&this.close;
    const {position,width,angle,elevation,inside,aperture}=close||this.shot;
    const wide=this.shot===hero, electronic=this.rig.electronic;
    // Pick the lens after the cut. It sets both projection and distance
    // and must agree with the new shot on its very first frame.
    const fov=wide?lenses.wide:lenses.close;
    const [x,y,z]=position;
    const elapsed=source?Math.max(0,time-source.origin-this.start):0;
    const glide=auto?Math.sin(elapsed*(this.insert?.69:.228)):0;
    const dir=(this.index%2===0?1:-1);
    let azimuth=angle, tilt=elevation;
    if(auto&&wide&&this.index){
      azimuth=[.17,-.21,-.27,.21][Math.floor(this.index/4)%4];
      tilt=[.4,.15,.6,.26][Math.floor(this.index/4)%4];
    }
    if(!wide&&auto)azimuth-=dir*.16;
    // Maintain headroom on ultrawide displays and avoid pushing the
    // camera through the opposite wall in portrait orientation.
    const aspect=this.camera.aspect;
    const target=wide?(electronic?27.4:28):width*(this.insert&&!close?.86:1);
    const framing=wide?clamp(aspect,.89,2.08):clamp(aspect,.84,1.66);
    // Prevent pillars crossing the lens during a long pullback, and give
    // the side sweeps room to show the instrument at the lip of the stage.
    const pan=azimuth+dir*glide*(wide?.18:close?.245:.298);
    const range=target/(2*framing*Math.tan(fov*Math.PI/360));
    const distance=inside?Math.min(.84,range):range;
    return {fov,x,y:wide&&electronic?3.03:y,z,aperture:aperture??this.shot.aperture,
      distance:distance*(1-(wide?.079:.094)*glide),
      azimuth:wide?clamp(pan,-.35,.35):pan,
      tilt:tilt+glide*(wide?.033:.061)};
  }
  frame(source,reduced,time){
    const pose=this.pose(source,reduced,time);
    const {x,y,z,azimuth,tilt,distance}=pose;
    this.last={...pose};
    this.camera.fov=pose.fov;
    this.camera.position.setFromSphericalCoords(distance,Math.PI*.5-tilt,azimuth);
    this.camera.position.x+=x;this.camera.position.y+=y;this.camera.position.z+=z;
    this.camera.lookAt(x,y,z);
  }
  orbit(dx,dy,scale){
    const p=this.manual||{...this.last};
    p.azimuth=clamp(p.azimuth-dx,-1.36,1.36);
    p.tilt=clamp(p.tilt+dy,.035,1.37);
    p.distance=clamp(p.distance*scale,Math.min(1.6,this.last.distance*.56),49);
    this.manual=p;
  }
}
