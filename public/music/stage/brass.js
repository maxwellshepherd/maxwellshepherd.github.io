import {surface,gold,brass,black,silver,ivory,bronze} from './materials.js';
import * as T from '../vendor/three.module.min.js';
import {pi,tau,clamp,vec,part,group,moving,drum,ball,ring,hoop,rod,lathe,bend} from './rig.js';
import {hold,smooth} from './motion.js';
import {brass as fingering} from './fingering.js';

const lacquer=surface(0xffcb6a,.96,.91),bellGold=surface(0xeaa747,.94,.87,13);
// Players in one section rarely own matching instruments.
const yellow={lacquer,brass,gold,flare:bellGold};
const nickel={lacquer:surface(0xd9d2c2,.95,.9),brass:surface(0xc9c1b0,.94,.86),gold:surface(0xcfc3a4,.94,.86),flare:surface(0xd6cdb9,.95,.88,13)};
const rose={lacquer:surface(0xd99463,.95,.9),brass:surface(0xb67a4c,.92,.8),gold:surface(0xcf8f58,.94,.86),flare:surface(0xc67d4c,.94,.87,13)};
const plated={lacquer:surface(0xe4e2dc,.96,.93),brass:surface(0xd3d0c8,.95,.9),gold,flare:surface(0xe2ded4,.96,.92,13)};
const hide=surface(0x4b2b19,.02,.3,3.2),seam=surface(0xb39a70,0,.2);
function bell(p,x,y,z,scale,angle,{lacquer,flare}=yellow){
  const b=group(p,x,y,z);b.rotation.x=angle;b.scale.setScalar(scale);
  b.name='Brass bell';
  // A continuous bore, with a return along the inner wall and a rolled rim.
  const profile=[];
  for(let i=0;i<=28;i++){
    const u=i/28;
    profile.push([.047+.049*u+.22*u**5,.561*u-.054*u**5]);
  }
  const bore=profile.map(([r,y],i)=>[r-.006,y+.005*i/28]).reverse();
  lathe(b,flare,0,0,0,[...profile,...bore]);
  hoop(b,lacquer,0,.508,0,.317,.008);
  for(const y of [.024,.043])hoop(b,lacquer,0,y,0,.05,.004);
  drum(b,black,0,.004,0,.043,.004);
  return b;
}
// Two straight legs joined by a true half circle.
function crook(p,m,x,top,bottom,width,z,r){
  const a=width/2,s=Math.sign(bottom-top),end=bottom-s*a;
  const legs=[0,.5,1].map(u=>top+(end-top)*u);
  bend(p,m,[...legs.map(y=>[x-a,y,z]),
    ...Array.from({length:7},(_,i)=>[x-a*Math.cos((i+1)*pi/8),end+s*a*Math.sin((i+1)*pi/8),z]),
    ...legs.slice().reverse().map(y=>[x+a,y,z])],r,40);
  for(const side of [-a,a])rod(p,silver,[x+side,top+(end-top)*.42,z],[x+side,top+(end-top)*.66,z],r*1.22);
}
function mouthpiece(p,x,y,z,scale=1,angle=-pi/2){
  const g=group(p,x,y,z);g.rotation.x=angle;g.scale.setScalar(scale);
  lathe(g,silver,0,0,0,[[.022,0],[.024,.079],[.028,.094],[.047,.128],
    [.052,.156],[.059,.16],[.059,.174],[.044,.174],[.041,.152],[.029,.135],[.011,.1],[.007,0]]);
  hoop(g,silver,0,.171,0,.051,.008);
  hoop(g,silver,0,.095,0,.029,.005);
}
function piston(p,x,y,z,r){
  const g=group(p,x,y,z);g.scale.setScalar(r);
  drum(g,brass,0,0,0,.055,.398);
  drum(g,bronze,0,0,0,.057,.103);
  for(const s of [-1,1]){
    drum(g,lacquer,0,s*.19,0,.063,.048);
    for(let i=0;i<3;i++)hoop(g,brass,0,s*(.17+.015*i),0,.063,.003);
  }
  drum(g,black,0,.216,0,.041,.005);
  const key=moving(group(g));
  drum(key,silver,0,.237,0,.021,.206);
  drum(key,brass,0,.329,0,.053,.022);
  hoop(key,gold,0,.34,0,.052,.005);
  ball(key,ivory,0,.343,0,.045,.009,.045);
  return pressure=>key.position.y=-.093*pressure;
}
function trumpet(g,index){
  const finish=index===1?plated:yellow,{lacquer,brass,gold}=finish;
  g.rotation.y=-1.01;
  bell(g,.078,.148,.381,.816,pi/2,finish);
  bend(g,lacquer,[[.078,.148,.383],[.078,.148,-.422],[.078,.113,-.567],
    [.078,-.048,-.601],[.078,-.147,-.517],[.078,-.153,-.158],[0,-.083,-.138]],.038,54);
  bend(g,lacquer,[[-.077,.115,-.616],[-.077,.115,.382],[-.077,.083,.502],
    [-.077,-.035,.546],[-.077,-.136,.475],[-.077,-.144,.242],[0,-.089,.138]],.028,49);
  mouthpiece(g,-.077,.115,-.612,.9);
  for(const z of [-.406,.31]){
    rod(g,brass,[-.077,.115,z],[.081,.149,z],.013);
    for(const x of [-.077,.078]){
      const y=x<0?.115:.148;
      rod(g,gold,[x,y,z-.029],[x,y,z+.025],x<0?.035:.044);
    }
  }
  for(const [z,end,dir] of [[-.139,-.443,-1],[.139,.434,1]]){
    bend(g,gold,[[0,.064,z],[-.143,.064,z],[-.157,.064,end-dir*.064],[-.157,.016,end],
      [-.157,-.05,end],[-.157,-.095,end-dir*.064],[-.143,-.095,z],[0,-.095,z]],.022,44);
    for(const h of [.064,-.095])rod(g,silver,[-.157,h,z+dir*.099],[-.157,h,end-dir*.101],.027);
    ring(g,brass,-.157,.124,z+dir*.098,.052,.01).rotation.y=pi*.5;
  }
  bend(g,brass,[[0,.065,0],[.158,.065,0],[.207,0,0],[.158,-.092,0],[0,-.092,0]],.026);
  return [-.139,0,.139].map(z=>piston(g,0,0,z,1));
}
function trombone(g){
  g.rotation.y=-.65;
  // Keep both slide tubes outside the rolled lip, even with the
  // reinforcement sleeves passing the bell in sixth and seventh position.
  const rail=-.25;
  bell(g,.162,.189,.31,1.067,pi/2);
  bend(g,lacquer,[[.162,.189,.324],[.162,.189,-.839],[.162,.156,-1.01],
    [.162,.009,-1.063],[.162,-.134,-.998],[.162,-.147,-.804],[.162,-.147,-.223],[rail,-.147,-.132]],.043,64);
  rod(g,gold,[.162,.189,-.765],[.162,-.147,-.765],.027);
  rod(g,brass,[.075,.025,-.789],[.235,.025,-.789],.082);
  for(const y of [-.147,.144]){
    rod(g,silver,[rail,y,-.191],[rail,y,.933],.023);
    rod(g,brass,[rail,y,-.223],[rail,y,-.071],.036);
  }
  rod(g,brass,[rail,.144,-.155],[.162,.19,-.155],.029);
  rod(g,brass,[rail,-.152,-.122],[rail,.152,-.122],.023);
  mouthpiece(g,rail,.144,-.218,1.21);
  // The hand brace stays fixed to the mouthpiece receiver.
  for(const y of [-.147,.144]){
    for(const z of [-.21,-.172,-.089])rod(g,gold,[rail,y,z-.006],[rail,y,z+.006],.04);
    rod(g,silver,[rail,y,-.07],[rail,y,-.025],.03);
  }
  for(const z of [-.825,-.69,-.227]){
    for(const y of [-.147,.189])rod(g,brass,[.162,y,z-.024],[.162,y,z+.024],.048);
  }
  const slide=moving(group(g));
  slide.name='Trombone slide';
  for(const y of [-.147,.144]){
    rod(slide,lacquer,[rail,y,.01],[rail,y,1.01],.031);
    for(const z of [.054,.918])rod(slide,brass,[rail,y,z-.04],[rail,y,z+.04],.037);
  }
  const end=Array.from({length:17},(_,i)=>[rail,-.0015+.1455*Math.cos(pi*i/16),1.008+.146*Math.sin(pi*i/16)]);
  bend(slide,gold,end,.032,32);
  rod(slide,brass,[rail,.144,.092],[rail,-.147,.092],.022);
  for(const y of [-.147,.144]){
    for(const z of [.018,.087,.891,.946])rod(slide,gold,[rail,y,z-.006],[rail,y,z+.006],.039);
  }
  rod(slide,gold,[rail,-.134,1.012],[rail,-.055,1.181],.011);
  return extension=>slide.position.z=.79*extension;
}
// A horn lever ends in a thin plate with rounded corners, dished for a
// fingertip. The hollow bends whatever it mirrors, as a flat tile never does.
const plate=new T.SphereGeometry(1,36,18);
{
  const at=plate.attributes.position,face=plate.attributes.normal,a=.029,b=.05,c=.0055;
  for(let i=0;i<at.count;i++){
    const h=clamp(at.getY(i),-1,1),angle=Math.atan2(-at.getZ(i),at.getX(i)),t=Math.sqrt(Math.sqrt(Math.max(0,1-h*h)));
    const round=v=>Math.sign(v)*Math.sqrt(Math.abs(v)),u=t*round(Math.cos(angle)),v=t*round(Math.sin(angle));
    const x=a*u,y=b*v;
    const slope=vec(4*u**3/a,4*v**3/b,2*h/c);
    slope.x-=slope.z*7*x;slope.y-=slope.z*4.4*y;slope.normalize();
    at.setXYZ(i,x,y,c*h+3.5*x*x+2.2*y*y);
    face.setXYZ(i,slope.x,slope.y,slope.z);
  }
}
// One continuous wrap, read from the mouthpiece to the bell. The leadpipe
// follows the outside of the coil into the valves. The bell branch leaves
// them, widens around the body and turns out towards the hall.
function horn(g,index){
  const finish=[yellow,nickel,rose][index],{lacquer,brass,gold}=finish;
  g.rotation.y=[-.16,-.05,-.24][index];g.rotation.z=[.05,-.09,.02][index];
  const on=(r,deg,z)=>[r*Math.cos(deg*pi/180),r*Math.sin(deg*pi/180),z];
  const arc=(r,from,to,z,n=24)=>Array.from({length:n+1},(_,i)=>on(r,from+(to-from)*i/n,z));
  const aim=vec(.72,.03,.69).normalize(),mouth=vec(.3,-.455,.075);
  bend(g,lacquer,[[.19,.01,-.07],[.33,.07,-.055],[.405,.2,-.035],...arc(.47,48,272,-.02,30),
    [.16,-.474,-.006],mouth.clone().addScaledVector(aim,-.07).toArray(),mouth.toArray()],.027,120,.066);
  const flare=group(g,...mouth.toArray());
  flare.quaternion.setFromUnitVectors(vec(0,1,0),aim);
  // The throat is already part of the wrap, so the flare is short and wide.
  bell(flare,0,0,0,[1.35,1.22,1.29][index],0,finish).scale.y=[.86,.93,.82][index];
  if(index===1){
    // This bell unscrews to fit a flat case. Two milled rings meet at the joint.
    for(const [y,r] of [[-.031,.074],[-.012,.077]])drum(flare,y<-.02?gold:silver,0,y,0,r,.017);
    for(let i=0;i<28;i++)ball(flare,silver,.0775*Math.cos(i*tau/28),-.012,.0775*Math.sin(i*tau/28),.0032,.008,.0032);
  }else if(index===2){
    // Bare hands tarnish rose brass, so a leather guard is laced round the
    // tube where the left hand holds it. The lacing runs along the inside.
    bend(g,hide,arc(.47,183,229,-.02,16),.0515,40,.0575);
    for(const deg of [183,229])bend(g,seam,Array.from({length:17},(_,i)=>{
      const a=i*tau/16,r=deg<200?.0525:.0585;
      return on(.47+r*Math.cos(a),deg,-.02+r*Math.sin(a));
    }),.0032,32);
    for(let i=0;i<11;i++){
      const deg=185+4*i,r=.0525+.006*i/11;
      rod(g,seam,on(.47-r*.93,deg,-.02+r*.42),on(.47-r*.93,deg+2.6,-.02-r*.42+.02),.0032);
    }
  }
  bend(g,brass,[[-.605,.488,.085],[-.47,.497,.05],[-.32,.51,.01],...arc(.531,108,-24,-.02,18),
    [.4,-.235,-.02],[.27,-.12,-.05],[.19,-.03,-.075]],.021,96,.028);
  // Tube enters the first valve through stepped ferrules. The main tuning
  // slide sits just before it, with a bright inner leg.
  const sleeve=(a,b,r,m=brass)=>{
    rod(g,m,a,b,r);
    const way=vec(...b).sub(vec(...a)).normalize();
    for(const end of [a,b])rod(g,gold,vec(...end).addScaledVector(way,-.0045).toArray(),vec(...end).addScaledVector(way,.0045).toArray(),r+.0035);
  };
  sleeve([.245,-.093,-.058],[.212,-.057,-.068],.031);
  sleeve([.262,.036,-.066],[.222,.02,-.069],.032);
  sleeve([.352,-.193,-.032],[.302,-.149,-.043],.03,silver);
  // A lyre brace ties the leadpipe to the outer coil.
  rod(g,silver,[-.36,.507,.018],[-.315,.352,-.02],.008);
  for(const [x,y,z] of [[-.36,.507,.018],[-.315,.352,-.02]])ball(g,silver,x,y,z,.02,.013,.02);
  const lead=group(g,-.605,.488,.085);
  lead.quaternion.setFromUnitVectors(vec(0,1,0),vec(-.17,-.011,.044).normalize());
  mouthpiece(lead,0,0,0,.87,0);
  // Each inner loop leaves a rotor and returns to it.
  // Two doubles and a compensating horn each coil differently.
  // Every loop ends in two ports at the back of the valves.
  const loops=[[[.392,9,-.052,.026,[.236,.05],[.236,-.012]],[.425,250,-.108,.023,[.1,.05],[-.02,.05]],[.318,189,-.022,.024,[-.236,-.012],[-.236,.05]]],
    [[.4,120,-.052,.026,[-.2,.052],[-.067,.052]],[.345,20,-.088,.022,[-.2,-.012],[-.067,-.012]],[.285,300,-.022,.022,[.199,-.012],[.066,-.012]]],
    [[.35,60,-.045,.028,[.066,.052],[.199,.052]],[.275,235,-.028,.023,[-.2,-.012],[-.067,-.012]]]][index];
  const outer=loops[0][0];
  // Tubing is bent round a former, so it leaves the valves in one long
  // easing curve and never turns a corner.
  const coil=([r,start,z,,first,last],u)=>{
    const reach=smooth(Math.min(u,1-u)/.3),[x,y]=u<.5?first:last,[X,Y]=on(r,start+342*u,0);
    return [x+(X-x)*reach,y+(Y-y)*reach,z+(-.105-z)*(1-reach)];
  };
  for(const loop of loops)bend(g,loop[0]===outer?lacquer:gold,Array.from({length:49},(_,k)=>coil(loop,k/48)),loop[3],112);
  for(const loop of loops)for(const [a,b] of [[.004,.022],[.996,.978]])sleeve(coil(loop,a),coil(loop,b),loop[3]+.0035);
  // Each brace ends in a small saddle, soldered to the curve of the tube.
  const brace=(a,b,r)=>{
    rod(g,gold,a,b,r);
    const along=vec(...b).sub(vec(...a)).normalize();
    for(const [end,s] of [[a,1],[b,-1]]){
      const foot=group(g,...vec(...end).addScaledVector(along,s*.026).toArray());
      foot.quaternion.setFromUnitVectors(vec(0,1,0),along);
      ball(foot,brass,0,0,0,.024,.0065,.024);ball(foot,gold,0,s*.007,0,.015,.008,.015);
    }
  };
  // They only reach where the body tube runs outside the coil, from 60 to
  // 262 degrees.
  for(const [loop,angles] of new Map([[loops[0],[100,176,246]],[loops.at(-1),loops.length>1?[138,212]:[100,176,246]]])){
    for(const deg of angles){
      const u=((deg-loop[1])%360+360)%360/342;
      if(u>.16&&u<.84){
        const foot=coil(loop,u),out=loop[3]*.8/Math.hypot(foot[0],foot[1]);
        brace([foot[0]*(1+out),foot[1]*(1+out),foot[2]],on(.435,deg,-.022),.0085);
      }
    }
  }
  for(const deg of [90,35])brace(on(.47,deg,-.02),on(.531,deg,-.02),.009);
  // Ferrules cover the joints where one length of tube meets the next.
  for(const [r,start,z,bore] of loops)for(const share of [.41,.62]){
    const deg=start+342*share,[x,y]=on(r,deg,0),a=(deg+90)*pi/180,c=Math.cos(a),s=Math.sin(a);
    rod(g,brass,[x-.03*c,y-.03*s,z],[x+.03*c,y+.03*s,z],bore+.004);
    for(const e of [-.03,.03])rod(g,gold,[x+(e-.004)*c,y+(e-.004)*s,z],[x+(e+.004)*c,y+(e+.004)*s,z],bore+.0065);
  }
  for(const [r,deg,w] of [[.47,62,.034],[.47,128,.041],[.47,236,.055],[.531,20,.028],[.531,82,.024]]){
    const [x,y]=on(r,deg,0),a=(deg+90)*pi/180;
    rod(g,brass,[x-.024*Math.cos(a),y-.024*Math.sin(a),-.02],[x+.024*Math.cos(a),y+.024*Math.sin(a),-.02],w);
  }
  const valves=[];
  rod(g,brass,[-.2,.02,-.04],[.199,.02,-.04],.036);
  // The levers pivot on one steel rail between two posts.
  rod(g,silver,[-.262,.047,.128],[.262,.047,.128],.0075);
  for(const x of [-.262,.262]){
    rod(g,gold,[x,.047,.128],[x*.97,.02,-.02],.0085);
    ball(g,gold,x,.047,.128,.013);
  }
  for(let i=0;i<4;i++){
    const x=-.2+i*.133;
    const body=group(g,x,.02,.0);
    rod(body,brass,[0,0,-.15],[0,0,.085],.06);
    for(const z of [-.15,.085])ring(body,gold,0,0,z,.055,.009);
    // Bearing cap: a milled rim, a turned step and two cork stops.
    // Three makers, three caps: milled, domed, and flat with a screw ring.
    if(index===1){
      ball(body,gold,0,0,.084,.056,.056,.02);ring(body,brass,0,0,.09,.05,.0035);
    }else{
      rod(body,index?brass:silver,[0,0,.085],[0,0,index?.099:.094],index?.052:.041);
      ring(body,index?gold:brass,0,0,index?.099:.094,index?.047:.036,.004);
      const teeth=index?6:12;
      for(let k=0;k<teeth;k++)ball(body,index?silver:gold,(index?.036:.0575)*Math.cos(k*tau/teeth),(index?.036:.0575)*Math.sin(k*tau/teeth),index?.1:.09,index?.006:.0045);
    }
    for(const s of [-1,1]){
      rod(body,black,[s*.026,-.028,.094],[s*.026,-.028,.106],.0065);
      rod(body,gold,[s*.055,0,-.045],[s*.078,0,-.045],.028);
    }
    const cap=moving(group(body,0,0,.099));
    ball(cap,silver,0,0,0,.02,.02,.011);
    rod(cap,gold,[0,0,0],[-.04,.02,0],.009);
    const lever=moving(group(body,0,.027,.092));
    rod(lever,brass,[0,0,0],[.012,.15,.04],.0095);
    rod(lever,gold,[-.017,.02,.036],[.017,.02,.036],.0135);
    // A ball link carries the movement down to the stop arm.
    rod(lever,silver,[-.017,.02,.036],[-.04,-.007,.016],.0045);
    ball(lever,silver,-.04,-.007,.016,.0085);
    const touch=group(lever,.012,.166,.046);touch.rotation.x=-.2;
    // Finger plates are paddles, round coins or long spatulas.
    if(index===1){
      rod(touch,brass,[0,0,-.005],[0,0,.004],.034);ring(touch,gold,0,0,.004,.031,.004);
    }else part(touch,plate,index?silver:gold,0,index?.012:0,0,index?.8:1,index?1.32:1,1);
    rod(lever,gold,[.012,.112,.031],[.012,.15,.042],.0135);
    // Front slides belong to the F side, the shorter rear set to B flat.
    crook(body,gold,0,-.03,[[-.17,-.13,-.215,-.25],[-.2,-.15,-.24,-.17],[-.23,-.14,-.27,-.12]][index][i],.062,.056,.017);
    if(i<3)crook(body,gold,0,.03,[[.17,.13,.2],[.14,.11,.23],[.12,.1,.15]][index][i],.058,-.118,.015);
    valves.push(p=>{cap.rotation.z=p*.94;lever.rotation.x=-.306*p;});
  }
  return valves;
}
function tuba(g){
  g.rotation.y=-.22;
  bend(g,lacquer,[[.384,.624,0],[.384,-.253,0],[.358,-.511,0],[.203,-.66,0],
    [-.162,-.66,0],[-.351,-.51,0],[-.384,-.214,0],[-.384,.39,0]],.127,72,.1);
  bend(g,gold,[[-.384,.384,0],[-.343,.584,0],[-.119,.694,0],[.103,.574,0],
    [.145,.277,0],[.145,-.235,0],[.086,-.399,0],[-.089,-.383,0],[-.153,-.201,0],[-.153,-.03,.06],[-.153,.04,.19]],.1,84,.052);
  bell(g,.384,.571,0,2.31,.12);
  for(const [x,y,r] of [[-.384,.34,.104],[.384,.504,.131],[.145,.337,.086],[-.384,-.19,.112],[.384,-.19,.125]]){
    hoop(g,brass,x,y,0,r,.009);hoop(g,gold,x,y+.032,0,r,.008);
  }
  // Pass behind the valve tops, clear of the finger buttons.
  bend(g,lacquer,[[.17,.05,.2],[.27,.12,.175],[.283,.3,.128],[.262,.5,.122],
    [.12,.592,.125],[-.386,.572,.132],[-.556,.57,.299],[-.576,.625,.486]],.033,60,.024);
  mouthpiece(g,-.576,.625,.484,1.51,1.12);
  const actions=[];
  for(let i=0;i<4;i++){
    const x=-.313+i*.161,h=[-.23,-.145,-.318,-.468][i];
    actions.push(piston(g,x,.103,.222,1.16));
    crook(g,gold,x,-.06,h-.062,.092,.236,.029);
  }
  return actions;
}
export function brassVoice(p,type,index){
  const slide=type==='Trombones';
  const keys=({Horns:horn,Trumpets:trumpet,Trombones:trombone,Tuba:tuba})[type](p,index);
  const pressed=(f,i)=>type==='Horns'&&i===3?f?.thumb:f?.pressed.includes(i+1);
  return (note,t,upcoming)=>{
    const f=note&&fingering(type,note.pitch),next=upcoming&&fingering(type,upcoming.pitch);
    const mix=next?smooth(1+(t-upcoming.t)/(slide?.082:.057)):0;
    const motion=note?hold(note,t,.128)*(1-mix):0;
    if(slide){
      keys((f?.extension||0)*motion+(next?.extension||0)*mix);
    }else{
      keys.forEach((move,i)=>move((pressed(f,i)?motion:0)+(pressed(next,i)?mix:0)));
    }
  };
}
