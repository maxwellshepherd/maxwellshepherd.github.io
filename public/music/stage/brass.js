import {surface,gold,brass,black,silver,ivory,bronze} from './materials.js';
import {pi,tau,group,moving,drum,ball,ring,hoop,rod,lathe,bend} from './rig.js';
import {hold,smooth} from './motion.js';
import {brass as fingering} from './fingering.js';

const lacquer=surface(0xffcb6a,.96,.91),bellGold=surface(0xeaa747,.94,.87,13);
function bell(p,x,y,z,scale,angle){
  const b=group(p,x,y,z);b.rotation.x=angle;b.scale.setScalar(scale);
  b.name='Brass bell';
  // A continuous bore, with a return along the inner wall and a rolled rim.
  const profile=[];
  for(let i=0;i<=28;i++){
    const u=i/28;
    profile.push([.047+.049*u+.22*u**5,.561*u-.054*u**5]);
  }
  const bore=profile.map(([r,y],i)=>[r-.006,y+.005*i/28]).reverse();
  lathe(b,bellGold,0,0,0,[...profile,...bore]);
  hoop(b,lacquer,0,.508,0,.317,.008);
  for(const y of [.024,.043])hoop(b,lacquer,0,y,0,.05,.004);
  drum(b,black,0,.004,0,.043,.004);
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
function trumpet(g){
  g.rotation.y=-1.01;
  bell(g,.078,.148,.381,.816,pi/2);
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
function horn(g){
  g.rotation.y=-.16;
  for(let i=0;i<3;i++){
    const r=.564-.094*i,sign=i%2?1:-1,depth=-.084+i*.059;
    const coil=Array.from({length:46},(_,k)=>{
      const a=(-.27+k*.036)*pi;
      return [Math.sin(a)*r,-Math.cos(a)*r,depth];
    });
    const [x,y,z]=coil[0],last=coil.at(-1);
    bend(g,lacquer,[[sign*.119,-.027,.077],[x+.097,y+.044,z],...coil,
      [last[0]*.89,last[1]-.056,z],[sign*.107,.137,.085]],.035+i*.003,96);
  }
  bend(g,brass,[[-.115,.102,0],[-.45,.23,-.136],[-.61,.402,-.133],[-.734,.58,-.041]],.025,32);
  const lead=group(g,-.734,.58,-.041);lead.rotation.z=.64;mouthpiece(lead,0,0,0,.87,.36);
  bend(g,lacquer,[[.143,.03,-.058],[.46,-.238,-.055],[.458,-.061,-.026],[.29,.101,.131],[.39,.147,.225]],.079,39);
  const flare=group(g,.39,.147,.221);flare.rotation.y=1.12;
  bell(flare,0,0,0,1.56,1.38);
  const valves=[];
  for(let i=0;i<4;i++){
    const x=-.212+i*.123,y=.079-.03*i;
    const body=group(g,x,y,.082);
    rod(body,brass,[0,0,-.198],[0,0,.103],.066);
    ring(body,gold,0,0,.103,.061,.009);
    const cap=moving(group(body,0,0,.117));
    ball(cap,silver,0,0,0,.02,.02,.011);
    rod(cap,gold,[0,0,0],[-.044,.022,0],.009);
    const lever=moving(group(body,0,.027,.104));
    rod(lever,brass,[0,0,0],[.026,.176,.04],.012);
    ball(lever,gold,.026,.188,.04,.038,.061,.014);
    const h=-.143-i*.044;
    bend(body,gold,[[-.042,0,0],[-.052,h,.014],[0,h-.06,.014],[.052,h,.014],[.042,0,0]],.019,28);
    valves.push(p=>{cap.rotation.z=p*.94;lever.rotation.x=-.306*p;});
  }
  return valves;
}
function tuba(g){
  g.rotation.y=-.22;
  bend(g,lacquer,[[.384,.624,0],[.384,-.253,0],[.358,-.511,0],[.203,-.66,0],
    [-.162,-.66,0],[-.351,-.51,0],[-.384,-.214,0],[-.384,.39,0]],.127,64);
  bend(g,gold,[[-.384,.384,0],[-.343,.584,0],[-.119,.694,0],[.103,.574,0],
    [.145,.277,0],[.145,-.235,0],[.086,-.399,0],[-.089,-.383,0],[-.153,-.201,0],[-.153,.071,.147]],.081,72);
  bell(g,.384,.571,0,2.31,.12);
  for(const [x,y,r] of [[-.384,.34,.131],[.384,.504,.131],[.145,.337,.084],[-.384,-.19,.13],[.384,-.19,.13]]){
    hoop(g,brass,x,y,0,r,.009);hoop(g,gold,x,y+.032,0,r,.008);
  }
  bend(g,lacquer,[[.136,.068,.184],[.315,.204,.181],[.317,.487,.198],
    [.116,.556,.196],[-.386,.511,.185],[-.556,.538,.299],[-.576,.625,.486]],.033,42);
  mouthpiece(g,-.576,.625,.484,1.51,1.12);
  const actions=[];
  for(let i=0;i<4;i++){
    const x=-.313+i*.161,h=[-.23,-.145,-.318,-.468][i];
    actions.push(piston(g,x,.103,.222,1.16));
    bend(g,gold,[[x-.031,.037,.222],[x-.055,-.059,.225],[x-.055,h,.247],
      [x,h-.067,.249],[x+.055,h,.247],[x+.055,-.059,.225],[x+.031,.037,.222]],.032,32);
    for(const s of [-1,1])drum(g,brass,x+s*.055,-.116,.232,.036,.077);
  }
  return actions;
}
export function brassVoice(p,type){
  const slide=type==='Trombones';
  const keys=({Horns:horn,Trumpets:trumpet,Trombones:trombone,Tuba:tuba})[type](p);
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
