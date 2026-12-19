import * as T from '../vendor/three.module.min.js';
import {gold,brass,bronze,black,silver,ivory,walnut,oak,surface} from './materials.js';
import {vec,part,pi,group,moving,box,drum,ball,rod,bend,carve,between,wire} from './rig.js';
import {hold,hit,smooth,strength,clamp01} from './motion.js';
import {stoppedString} from './fingering.js';

const ebony=surface(0x171212,.04,.74,1),maple=surface(0xe6ad68,.04,.4,1);
const inlay=surface(0x301514,.02,.38), hair=surface(0xffedc5,.06,.39);
const varnish=[0xb44312,0x8b2e0f,0xa94813,0x8c360c,0xb4561c,0x8c2509].map(c=>surface(c,.025,.86,4));

// Longitudinal stations of the plates. Separate profiles for the viols
// (sloping shoulders) and the violin family with projecting corners.
function bouts(bass){
  const right=new T.CurvePath();
  const points=bass?[
    [.262,0,.43,.115,.43,.279],[.43,.401,.344,.491,.358,.515],
    [.214,.535,.191,.762,.318,.819],[.298,.843,.338,.891,.318,.971],
    [.298,1.107,.11,1.126,.068,1.277],[.054,1.286,.01,1.286,0,1.286]
  ]:[
    [.197,-.004,.374,.061,.391,.252],[.408,.41,.28,.447,.351,.529],
    [.269,.482,.224,.548,.211,.638],[.196,.744,.209,.821,.305,.797],
    [.258,.85,.332,.922,.297,1.048],[.268,1.219,.16,1.271,0,1.267]
  ];
  let p=new T.Vector2(0,0);
  for(const [x,y,u,v,h,k] of points){
    const q=new T.Vector2(h,k);
    right.add(new T.CubicBezierCurve(p,new T.Vector2(x,y),new T.Vector2(u,v),q));
    p=q;
  }
  const side=right.getPoints(15);
  return side.concat(side.slice(1,-1).reverse().map(p=>new T.Vector2(-p.x,p.y)));
}

function patch(cols,rows,at){
  const geo=new T.BufferGeometry(),vertices=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    vertices.push(...at(i/cols,j/rows,i,j));
    if(i<cols&&j<rows){
      const a=j*(cols+1)+i,b=a+cols+1;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

// Triangulate the actual outline, including both apertures, then refine
// long edges before arching. Scaling concentric outlines crosses the
// re-entrant corners of the C bouts and pinches the entire waist.
function soundHole(sign){
  const h=new T.Path();
  h.moveTo(sign*.139,.748);
  h.bezierCurveTo(sign*.107,.74,sign*.101,.787,sign*.131,.792);
  h.bezierCurveTo(sign*.192,.803,sign*.148,.628,sign*.175,.601);
  h.lineTo(sign*.192,.607);h.lineTo(sign*.175,.59);
  h.bezierCurveTo(sign*.182,.483,sign*.24,.493,sign*.236,.446);
  h.bezierCurveTo(sign*.233,.409,sign*.173,.421,sign*.194,.452);
  h.bezierCurveTo(sign*.204,.468,sign*.232,.46,sign*.222,.442);
  h.bezierCurveTo(sign*.177,.449,sign*.151,.509,sign*.15,.575);
  h.lineTo(sign*.136,.567);h.lineTo(sign*.149,.586);
  h.bezierCurveTo(sign*.154,.647,sign*.177,.768,sign*.139,.78);
  h.bezierCurveTo(sign*.152,.775,sign*.151,.753,sign*.139,.748);
  return h;
}

function arch(x,y){
  const height=Math.max(0,1-((y-.63)/.65)**2);
  const width=.292+.13*Math.exp(-((y-.24)**2)/.039)+.076*Math.exp(-((y-1)**2)/.031);
  const crown=Math.max(0,1-x*x/(width*width));
  return .017+.059*height*height*crown*crown;
}
function archedPlate(edge,front){
  const outline=new T.Shape(edge);
  if(front)outline.holes.push(soundHole(1),soundHole(-1));
  const plane=new T.ShapeGeometry(outline,10);
  const pos=Array.from(plane.attributes.position.array);
  const index=[],half=new Map();
  const distance=(a,b)=>(pos[a*3]-pos[b*3])**2+(pos[a*3+1]-pos[b*3+1])**2;
  function split(a,b,c){
    const ab=distance(a,b),bc=distance(b,c),ca=distance(c,a);
    if(Math.max(ab,bc,ca)<.046**2){index.push(a,b,c);return;}
    if(bc>ab&&bc>=ca)[a,b,c]=[b,c,a];
    else if(ca>ab)[a,b,c]=[c,a,b];
    const key=Math.min(a,b)*1000000+Math.max(a,b);
    let m=half.get(key);
    if(m===undefined){
      m=pos.length/3;
      half.set(key,m);
      pos.push((pos[a*3]+pos[b*3])/2,(pos[a*3+1]+pos[b*3+1])/2,0);
    }
    split(a,m,c);split(m,b,c);
  }
  const ids=plane.index.array;
  for(let i=0;i<ids.length;i+=3)split(ids[i],ids[i+1],ids[i+2]);
  const normal=[];
  for(let i=0;i<pos.length;i+=3){
    const x=pos[i],y=pos[i+1],z=arch(x,y);
    pos[i+2]=z;
    normal.push((z-arch(x+.001,y))*1000,(z-arch(x,y+.001))*1000,1);
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  return geo;
}
function bodyGeometry(bass){
  const edge=bouts(bass),n=edge.length;
  const at=(i,s,z)=>{
    const p=edge[i%n];
    return [p.x*s,(p.y-.64)*s+.64,z];
  };
  const ribs=patch(n,1,(_,v,i)=>at(i,.97,v-.5));
  const lip=patch(n,3,(_,v,i)=>{
    const [x,y]=at(i,.976+.024*Math.sin(pi*v),0);
    return [x,y,arch(x,y)*v];
  });
  function border(s,r){
    const pts=edge.map((p,i)=>{
      const [x,y]=at(i,s,0);
      return vec(x,y,arch(x,y)+.001);
    });
    return new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),244,r,6,true);
  }
  const trim=[.94,.96].map(s=>border(s,.0022));
  return {plate:archedPlate(edge,true),back:archedPlate(edge,false),lip,ribs,trim,roll:border(.993,.005)};
}
const bridgeY=.573, nutY=1.785, scaleLength=nutY-bridgeY;
function path(lane,u){
  const offset=lane-1.5;
  return vec(offset*(.043-.018*u),bridgeY+scaleLength*u,
    .249-.082*u-offset*offset*(.0078-.0042*u));
}
// The ebony board narrows and curves toward the nut. A stopped
// string rests one wire radius above this surface.
const boardHeight=(v,a)=>.216-.053*v-a*a*(.028-.014*v);
function deflection(lane,u){
  if(u>=1)return 0;
  const target=path(lane,u),v=(target.y-.822)/.961;
  const a=target.x/(.097-v*.045);
  return Math.max(0,target.z-boardHeight(v,a)-(.0038-.00045*lane));
}

function bridge(g){
  const h=new T.Shape();
  h.moveTo(-.086,.16);h.lineTo(-.084,.183);
  h.bezierCurveTo(-.042,.18,-.085,.222,-.083,.224);
  h.quadraticCurveTo(0,.269,.083,.224);
  h.bezierCurveTo(.085,.222,.042,.18,.084,.183);
  h.lineTo(.086,.16);h.lineTo(.051,.16);
  h.bezierCurveTo(.055,.207,-.055,.207,-.051,.16);h.closePath();
  for(const x of [-.048,0,.048]){
    const eye=new T.Path();
    eye.absellipse(x,x===0?.22:.204,.012,.009,0,2*pi,true);
    h.holes.push(eye);
  }
  const b=carve(g,maple,0,bridgeY+.009,0,h,.018,.002);
  b.rotation.x=pi*.5;
  for(const x of [-.071,.071])box(g,maple,x,bridgeY,.156,.048,.023,.014);
}

function scroll(g,bass){
  const peg=group(g,0,nutY,.106);
  for(const sign of [-1,1]){
    const x=.047*sign;
    bend(peg,oak,[[x,0,.005],[x,.102,-.021],[x,.233,-.069],[x,.296,-.036]],.022);
    const spiral=[];
    for(let k=0;k<=50;k++){
      const a=k*.199,r=.094-.00172*k;
      spiral.push([x+.00034*k*sign,.325-r*Math.cos(a),-.022+r*Math.sin(a)]);
    }
    bend(peg,walnut,spiral,.021,60);
    bend(peg,oak,spiral.map(([x,y,z])=>[x+.017*sign,y,z]),.006,60);
  }
  rod(peg,oak,[-.046,.322,-.02],[.046,.322,-.02],.067);
  for(let i=0;i<4;i++){
    const side=i%2?-1:1,y=.045+i*.056,z=-.024-i*.012;
    rod(peg,bass?gold:ebony,[-side*.083,y,z],[side*.117,y,z],.013);
    ball(peg,ebony,side*.143,y,z,.035,.046,.018).rotation.x=i%2?.76:-.36;
    ball(peg,bass?gold:maple,side*.18,y,z,.005,.009,.009);
    for(const x of [.071,.104]){
      rod(peg,bass?gold:ebony,[side*x,y,z],[side*(x+.008),y,z],bass?.029:.018);
    }
    const a=path(i,1);
    rod(g,silver,a.toArray(),[(i-1.5)*.016,nutY+y,.121+z],.0023);
  }
}

function buildBody(g,shape,label,index){
  const bass=label==='Double basses',cello=label==='Cellos';
  const rib=bass?.226:cello?.195:label==='Violas'?.145:.119;
  const finish=varnish[(index+(bass?3:cello?1:0))%varnish.length];
  part(g,shape.ribs,walnut,0,0,.088-rib*.5,1,1,rib);
  part(g,shape.plate,finish,0,0,.088).name='Soundboard';
  part(g,shape.back,finish,0,0,.088-rib,1,1,-1);
  part(g,shape.back,black,0,0,.062);
  for(const side of [1,-1]){
    const z=side===1?.088:.088-rib;
    part(g,shape.lip,finish,0,0,z,1,1,side);
    part(g,shape.roll,oak,0,0,z,1,1,side);
  }
  for(const trim of shape.trim)part(g,trim,inlay,0,0,.088);

  const top=patch(12,9,(u,v)=>{
    const a=(u-.5)*2;
    return [a*(.097-v*.045),.822+.961*v,boardHeight(v,a)];
  });
  part(g,top,ebony,0,0,0);
  for(const side of [-1,1]){
    const rail=patch(1,8,(u,v)=>[side*(.097-v*.045),.822+.961*v,.188-.039*v-.031*u]);
    part(g,rail,ebony,0,0,0);
  }
  const neck=rod(g,oak,[0,1.192,.055],[0,1.827,.105],.081,.048);
  neck.scale.z*=1.1;
  ball(g,oak,0,1.255,.017,.085,.093,.086);
  box(g,ebony,0,nutY,.155,.112,.017,.021);
  scroll(g,bass);bridge(g);
  const h=new T.Shape();
  h.moveTo(-.044,.054);h.quadraticCurveTo(-.035,.216,-.085,.345);
  h.quadraticCurveTo(0,.371,.085,.345);h.quadraticCurveTo(.035,.216,.044,.054);h.closePath();
  const tail=carve(g,ebony,0,0,.107,h,.021,.008);
  tail.rotation.x=.158;
  rod(g,ebony,[0,.082,.121],[0,-.012,.009],.013);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.037;
    ball(g,silver,x,.316,.188,.009);
    rod(g,silver,[x,.317,.187],path(i,0).toArray(),.0029);
  }
  if(!bass&&!cello){
    const rest=group(g,-.187,.119,.151);
    rest.rotation.z=.53;
    ball(rest,ebony,0,0,0,.183,.097,.035);
    for(const x of [-.041,.041]){
      rod(rest,silver,[x,-.078,-.009],[x,-.113,-.177],.008);
    }
    drum(g,ebony,0,-.022,0,.018,.051);
  }else{
    drum(g,silver,0,-.057,0,.012,.121);
    drum(g,ebony,0,-.016,0,.035,.075);
  }
}

export const bowTravel=.34;
function bow(g){
  const slide=moving(group(g));
  slide.name='Bow';
  const stick=surface(0x6f2a0c,.04,.71,1);
  bend(slide,stick,[[-.87,0,.081],[-.65,.017,.061],[.04,.029,.042],[.64,.017,.047],[.875,0,.078]],.012,30);
  box(slide,hair,0,0,.003,1.63,.037,.006);
  for(const y of [-.012,0,.012])rod(slide,hair,[-.814,y,.006],[.82,y,.006],.0026);
  box(slide,ebony,-.782,0,.041,.138,.052,.079);
  box(slide,silver,-.721,0,.021,.037,.056,.044);
  rod(slide,ebony,[-.712,0,.061],[-.512,0,.052],.021);
  rod(slide,silver,[-.889,0,.079],[-.831,0,.079],.021);
  for(let i=0;i<9;i++)rod(slide,silver,[-.644+i*.013,0,.057],[-.637+i*.013,0,.057],.022);
  const tip=new T.Shape();
  tip.moveTo(.768,.003);tip.lineTo(.842,.003);tip.lineTo(.882,.081);
  tip.quadraticCurveTo(.806,.083,.768,.003);
  carve(slide,stick,0,.018,0,tip,.033,.003).rotation.x=pi*.5;
  return slide;
}

// A rack with four independently hinged finger pads. The rack shifts up
// the neck for high positions. Its stop lands on the selected string.
function carriage(g,type){
  const side=group(g);
  const railZ=y=>.222-.034*(y-.805);
  const railX=-.141;
  const rail=rod(side,brass,[railX,.805,railZ(.805)],[railX,1.771,railZ(1.771)],.009);
  rail.name='Finger rail';
  for(const y of [.837,1.753]){
    const v=(y-.822)/.961;
    const x=-.097+v*.045;
    bend(side,brass,[[x,y,.174-.039*v],[x-.021,y,.178-.031*v],[railX,y,railZ(y)]],.006);
    drum(side,bronze,railX,y,railZ(y),.014,.024);
  }
  ball(side,gold,railX,.805,railZ(.805),.012);
  ball(side,gold,railX,1.771,railZ(1.771),.012);
  const fingers=[];
  for(let i=0;i<4;i++){
    const pivot=moving(group(g));
    pivot.name='Finger carriage';
    ball(pivot,bronze,0,0,0,.016);
    const arm=moving(rod(g,brass,[0,0,0],[0,0,.1],.009));
    const knuckle=moving(ball(g,gold,0,0,0,.015));
    const tip=moving(ball(g,ebony,0,0,0,.018,.017,.014));
    const link=moving(rod(g,silver,[0,0,0],[0,0,.1],.008));
    const pin=moving(rod(g,silver,[0,0,0],[0,0,.1],.006));
    fingers.push({pivot,arm,tip,link,knuckle,pin,elbow:vec()});
  }
  const spacing=type==='Double basses'?[1,2,2.5,3]:type==='Cellos'?[1,2,3,4]:[2,4,5,7];
  return (f,press,next,mix)=>{
    for(const [i,{pivot,arm,tip,link,knuckle,pin,elbow}] of fingers.entries()){
      const stop=f=>f.finger===i+1?f.steps:f.shift+spacing[i];
      const step=stop(f)*(1-mix)+stop(next)*mix;
      const force=(f.finger===i+1?press*(1-mix):0)+(next.finger===i+1?mix:0);
      const u=2**(-step/12);
      const lane=f.lane*(1-mix)+next.lane*mix;
      const target=path(lane,u);
      pivot.position.set(railX,target.y,railZ(target.y));
      tip.position.copy(target);tip.position.z+=.068-(.052+deflection(lane,u))*force;
      knuckle.position.set(-.099,target.y,Math.max(.225,tip.position.z+.048));
      between(arm,pivot.position,knuckle.position);
      // Keep the crosspiece above the other strings. Only the narrow
      // vertical pin and its ebony pad descend to the stopped string.
      elbow.copy(tip.position);
      elbow.z=Math.max(.23,tip.position.z+.031);
      between(link,knuckle.position,elbow);
      between(pin,elbow,tip.position);
    }
  };
}

// Plan each note once per player. The frog leaves one end of a stroke
// at the next attack. The speed is almost constant through the middle,
// with rounded turnarounds at either end and a lift for detached notes.
function bowing(index){
  const plans=new WeakMap();
  let last=null;
  function plan(n){
    if(!n||n.track.endsWith('pizz'))return null;
    if(plans.has(n))return plans.get(n);
    const detach=n.track.endsWith('spic'),trem=n.track.endsWith('trem');
    const strength=clamp01(n.dyn);
    const duration=detach?Math.min(.152,n.dur):n.dur;
    const passes=detach?1:Math.max(1,Math.ceil(duration/(1.94-.51*strength)));
    const span=bowTravel*(.64+.36*strength)*(detach?.39:trem?.27:Math.min(1,.36+duration*.93));
    const linked=last&&last.t<n.t&&n.t-last.off<.159;
    const direction=linked&&Math.abs(last.end)>.01?Math.sign(last.end):1;
    const start=linked?last.end:direction*span;
    const end=trem?0:direction*span*(passes%2?-1:1);
    last={start,end,t:n.t,off:n.t+n.dur,span,passes,duration,detach,trem,direction};
    plans.set(n,last);return last;
  }
  return (note,upcoming,t,approach)=>{
    const current=plan(note),next=plan(upcoming);
    let offset=0,hop=0;
    if(current){
      const {span,start,passes,duration,detach,trem,direction}=current;
      const age=t-note.t;
      const cycles=clamp01(age/duration)*passes;
      const i=Math.min(passes-1,Math.floor(cycles)),u=cycles-i;
      const x0=i===0?start:span*direction*(i%2?-1:1),x1=-span*direction*(i%2?-1:1);
      const ease=u<.16?u*u/.32:u>.84?.84-(1-u)**2/.32:u-.08;
      const progress=ease/.84;
      offset=x0+(x1-x0)*progress;
      if(trem){
        const phase=age*(47+index*.81);
        offset=start*(1-smooth(age/.031))+span*Math.sin(phase)*smooth(age/.031);
      }
      if(detach)hop=.061*smooth((u-.31)/.68);
      offset*=1-smooth((age-note.dur)/.137);
    }
    return {offset:offset*(1-approach)+(next?.start||0)*approach,hop:hop*(1-approach)};
  };
}

export function fiddle(g,label,shape,index){
  buildBody(g,shape,label,index);
  const strings=Array.from({length:4},(_,lane)=>
    wire(g,lane===0?maple:silver,path(lane,0),path(lane,1),.0038-.00045*lane));
  const slide=bow(g),fingers=carriage(g,label),sweep=bowing(index);
  slide.scale.x=label==='Double basses'?.77:label==='Cellos'?.84:.87;
  const pick=moving(group(g));
  ball(pick,ivory,0,0,0,.013,.022,.024);
  const pickLink=moving(rod(g,gold,[0,0,0],[0,0,.1],.008));
  const base=vec(.174,.803,.154);
  ball(g,brass,...base.toArray(),.027);
  const rest={lane:1,finger:0,shift:0,steps:0,length:1};
  return (note,t,upcoming)=>{
    const f=note&&stoppedString(label,note.pitch)||rest;
    const next=upcoming&&stoppedString(label,upcoming.pitch)||rest;
    const approach=upcoming?smooth(1+(t-upcoming.t)/.082):0;
    // Preserve the last hand position through the release, then return
    // it to first position without an instantaneous jump.
    const blend=note?Math.max(approach,upcoming?0:smooth((t-note.t-note.dur)/.13)):approach;
    const lane=f.lane*(1-blend)+next.lane*blend;
    const a=note?t-note.t:0,press=note?hold(note,t,.1):0;
    const pizz=note?.track.endsWith('pizz'),fast=note?.track.endsWith('spic');
    const force=note?strength(note,t):0;
    const fastNext=upcoming?.track.endsWith('spic');
    const drift=note?.006*press*Math.sin(pi*clamp01(a/note.dur)):0;
    const contact=(fast?.04:.068-drift)*(1-approach)+(fastNext?.04:.068)*approach;
    fingers(f,press,next,blend);
    const prepare=upcoming?.track.endsWith('pizz');
    const tug=pizz?.028*force:0;
    for(const [lane,string] of strings.entries()){
      const active=lane===f.lane;
      const stopping=lane===next.lane&&next.finger&&approach>.5;
      const length=stopping?next.length:active?f.length:1;
      const push=stopping?approach:press*(1-approach);
      string.press=deflection(lane,length)*push/string.scale.y;
      const amplitude=active?(pizz?tug*hit(note,t,4.6):.007*force*press):0;
      const slow=note?59+(note.pitch-36)*.92:0;
      if(prepare&&lane===next.lane)string.wave.set(next.length,.028*upcoming.dyn*approach,-1,.38);
      else string.wave.set(length,amplitude,a*slow,pizz?.38:contact/length);
    }
    // Rotate the hair into the tangent plane of the arched bridge before
    // translating along that plane. The frog and tip stay on the same line.
    const pt=path(lane,contact);
    const length=f.length*(1-blend)+next.length*blend;
    pt.z-=deflection(lane,length)*contact/length;
    const slope=-2*(lane-1.5)*(.0078-.0042*contact)/(.043-.018*contact);
    const angle=Math.atan(slope);
    const {offset:move,hop}=sweep(note,upcoming,t,approach);
    const pressure=(pizz?0:press)*(1-approach)+(prepare?0:approach);
    const lift=(pizz?press*(1-approach):0)+(prepare?approach:0);
    slide.rotation.y=-angle;
    slide.position.set(pt.x+move*Math.cos(angle),pt.y,
      pt.z+move*Math.sin(angle)+.003+.072*(1-pressure)+.097*lift
      +hop*pressure);
    pick.position.set(.128,.8,.188);
    if(pizz){
      const point=path(f.lane,f.length*.38);
      point.x+=tug+(.115-tug)*smooth(a/.063)-.012;
      point.z+=.012+.041*smooth(a/.078)-deflection(f.lane,f.length)*.38;
      pick.position.lerp(point,1-smooth((a-.07)/.16));
    }
    if(prepare){
      const point=path(next.lane,next.length*.38);
      point.x+=.028*upcoming.dyn*approach-.012;
      point.z+=.012-deflection(next.lane,next.length)*.38*approach;
      pick.position.lerp(point,smooth(approach*2));
    }
    between(pickLink,base,pick.position);
  };
}
export function plates(label){return bodyGeometry(label==='Double basses');}
