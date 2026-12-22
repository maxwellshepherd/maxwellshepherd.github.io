import * as T from '../vendor/three.module.min.js';
import {vec,between,group,drum,rod,ring,hoop,ball,bend,lathe,carve,moving,pi} from './rig.js';
import {gold,brass,black,silver,ivory,walnut,surface} from './materials.js';
import {woodwind,auxiliaryKeys} from './fingering.js';
import {hold,smooth} from './motion.js';

const grenadilla=surface(0x251718,.1,.73,1),cane=surface(0xecc78a,.04,.38,1);
const binding=surface(0x931931,.02,.44),pearl=surface(0xe4dcc9,.17,.81);
const layouts={
  flutes:{r:.047,y:[.224,.10,-.02,-.265,-.38,-.496],
    levers:{T:.211,B:.078,Ab:-.128,Eb:-.601,Cs:-.724,C:-.824,D:.341,Ds:.438}},
  clarinets:{r:.062,y:[.334,.173,.031,-.202,-.32,-.444],
    levers:{T:.292,R:.445,A:.473,Gs:.57,Tr:.403,Cs:-.079,E:-.67,F:-.752,Fs:-.575,Ab:-.482,B:.06}},
  oboe:{r:.056,y:[.319,.192,.057,-.148,-.276,-.414],
    levers:{I:.47,II:.57,Bb:-.777,B:-.68,C:-.737,Cs:-.622,Eb:-.526,F:-.358,Ab:-.051}},
  bassoons:{r:.078,y:[.371,.158,-.052,-.427,-.608,-.795],
    levers:{Bb:1.088,B:.914,C:.733,D:.549,Cs:.428,V:-.502,F:-.984,Fs:-.879,Eb:-.159,Ab:-.324,W:.282,Rb:-.626,A:.123}}
};
function collar(g,x,y,r,h=.028,m=silver){
  drum(g,m,x,y,0,r,h);
  for(const side of [-1,1])hoop(g,m,x,y+side*(h*.5+.003),0,r,.004);
}
function reed(g,x,y,z,s=1){
  const r=group(g,x,y,z);r.scale.setScalar(s);
  drum(r,silver,0,.042,0,.015,.084);
  drum(r,binding,0,.121,0,.021,.088);
  for(let i=0;i<9;i++)hoop(r,i===5?gold:binding,0,.09+i*.009,0,.021,.0028);
  for(const way of [-1,1]){
    const blade=drum(r,cane,0,.209,way*.006,.018,.107,.029);
    blade.scale.z*=.33;blade.rotation.x=-way*.058;
  }
}
// The boot holds two parallel bores, so its section is a rounded oblong.
function boot(g,m,low,high,r,bevel=.007){
  const s=new T.Shape(),q=r-bevel;
  s.absarc(0,0,q,pi/2,pi*1.5,false);s.absarc(.174,0,q-.006,-pi/2,pi/2,false);s.closePath();
  carve(g,m,0,low+bevel,0,s,high-low-2*bevel,bevel,20).rotation.x=-pi/2;
}
function tube(g,track,r){
  if(track==='flutes'){
    drum(g,silver,0,0,0,r,1.99);
    for(const y of [-.985,-.585,.51,.968])collar(g,0,y,r+.005);
    drum(g,silver,0,.995,0,.055,.039,.048);
    drum(g,gold,0,1.016,0,.037,.006);
    ball(g,silver,0,.742,.049,.066,.104,.017);
    ball(g,black,0,.742,.065,.024,.03,.003);
    ring(g,silver,0,.742,.066,.029,.003).scale.x*=.85;
    drum(g,black,0,-1.001,0,.043,.004);
  }else if(track==='bassoons'){
    const cherry=surface(0x6f3220,.045,.84,1);
    drum(g,cherry,0,.093,0,.096,2.454,.111);
    drum(g,cherry,.174,-.32,0,.091,1.62,.059);
    boot(g,cherry,-1.14,-.37,.106);
    boot(g,silver,-.4,-.35,.111);
    boot(g,silver,-1.192,-1.085,.112,.026);
    for(const y of [.88,1.278])collar(g,0,y,.113,.047);
    collar(g,.174,.457,.066);
    lathe(g,cherry,0,1.29,0,[[.109,0],[.112,.09],[.129,.16],[.127,.205],[.084,.205],[.077,0]]);
    lathe(g,ivory,0,1.491,0,[[.122,-.024],[.133,-.02],[.136,0],[.132,.02],[.118,.027],[.092,.023],[.083,.004]]);
    drum(g,black,0,1.312,0,.084,.005);
    bend(g,silver,[[.174,.46,0],[.167,.689,.01],[.235,.845,.037],[.42,.825,.123],[.47,.742,.272],[.502,.78,.405]],.016,42);
    const tip=group(g,.502,.78,.405);tip.rotation.x=1.21;
    reed(tip,0,0,0,.83);
  }else{
    const cl=track==='clarinets',base=cl?-.894:-.831;
    drum(g,grenadilla,0,(base+.772)/2,0,r+.009,.772-base,r-.006);
    const bell=group(g,0,base,0);bell.rotation.x=pi;
    lathe(bell,grenadilla,0,0,0,cl?
      [[.071,0],[.076,.104],[.09,.183],[.118,.24],[.153,.28],[.156,.306],[.129,.305],[.099,.245],[.068,.175],[.047,0]]:
      [[.065,0],[.079,.092],[.099,.156],[.111,.203],[.11,.236],[.097,.244],[.082,.231],[.077,.191],[.048,.066]]);
    hoop(bell,silver,0,cl?.293:.185,0,cl?.153:.108,.005);
    drum(bell,black,0,.073,0,.063,.005);
    for(const y of [base,-.104,.706])collar(g,0,y,y>.4?r:r+.008);
    if(cl){
      lathe(g,black,0,.714,0,[[.061,0],[.07,.069],[.071,.112],[.062,.18],[.059,.186],[.058,.26],[.049,.333],[.025,.451]]);
      for(const y of [.733,.874])collar(g,0,y,.065,.025);
      const blade=drum(g,cane,0,1.068,.04,.032,.186,.026);
      blade.rotation.x=-.193;blade.scale.z*=.13;
      for(const y of [.963,1.01]){
        collar(g,0,y,.059,.018,gold);
        rod(g,brass,[.042,y,.049],[.084,y,.049],.008);
        ball(g,gold,.084,y,.049,.013);
      }
    }else{
      drum(g,grenadilla,0,.792,0,r-.007,.064,r-.011);
      collar(g,0,.817,r-.007,.017);
      reed(g,0,.824,0);
    }
  }
}

// Each closed pad rests on a raised chimney. The actuator follows the
// rotating cup normal, so the fingertip stops at the face of the key.
function mechanism(tube,track){
  const {r,y,levers}=layouts[track],bass=track==='bassoons';
  const radius=bass?.11:r;
  const axle=radius+.043;
  const height=h=>bass?(h<-.76?.114:.109):track==='flutes'?r:r+.002-.009*h;
  for(const side of [-1,1]){
    const x=side*axle;
    rod(tube,silver,[x,y[5]-.044,radius+.022],[x,y[0]+.044,radius+.022],.007);
    for(const h of [y[0]+.044,y[2]-.046,y[3]+.046,y[5]-.044]){
      rod(tube,silver,[side*radius*.54,h,radius*.55],[x,h,radius+.022],.008);
      ball(tube,silver,x,h,radius+.022,.011);
    }
  }
  const keys=y.map((h,index)=>{
    const side=index<3?1:-1,w=track==='oboe'?.031:.035;
    const surface=height(h),closed=surface+.021,offset=side*axle;
    const base=group(tube,0,h,surface);
    rod(base,silver,[0,0,-.012],[0,0,.009],w*.89);
    ball(base,black,0,0,.009,w*.74,w*.74,.003);
    ring(base,silver,0,0,.011,w*.88,.004);
    const hinge=moving(group(tube,offset,h,closed));
    drum(hinge,silver,0,0,0,.011,.047);
    rod(hinge,silver,[0,0,0],[-offset+side*w,0,0],.006);
    const cup=group(hinge,-offset,0,0);
    cup.name='Key cup';
    ring(cup,silver,0,0,0,w,.006);
    const pad=ball(cup,pearl,0,0,.004,w*.94,w*.94,.01);
    ring(cup,silver,0,0,.011,w*.74,.003);

    // The support stays outside the lever's swept arc. A ball joint
    // above the touchpiece lets the link follow it through a half-hole.
    const pivot=vec(offset,h,radius+.137);
    rod(tube,brass,[offset,h,radius+.027],pivot.toArray(),.007);
    ball(tube,gold,...pivot.toArray(),.012);
    const finger=moving(ball(tube,walnut,0,0,0,.019));
    finger.name='Key finger';
    const link=moving(rod(tube,brass,[0,0,0],[0,.1,0],.006));
    link.name='Key linkage';
    const end=vec();
    return (chart,pressure,next,mix)=>{
      const down=(chart?.fingers[index]||0)*pressure+(next?.fingers[index]||0)*mix;
      const angle=side*(1-down)*Math.asin(.026/axle);
      hinge.rotation.y=angle;
      const z=.033+.013*(1-down);
      finger.position.set(offset*(1-Math.cos(angle))+z*Math.sin(angle),h,
        closed+offset*Math.sin(angle)+z*Math.cos(angle));
      end.copy(finger.position);end.z+=.012;
      between(link,pivot,end);
      pad.light=-.125*down;
    };
  });
  // Put the thumb vents behind the bore and stagger the pinky keys
  // around its sides instead of stacking them under the main fingers.
  const thumb={flutes:['B','T'],clarinets:['T','R'],oboe:['I'],
    bassoons:['W','D','C','Bb','B','V','A','Rb']};
  for(const [i,key] of auxiliaryKeys(track).entries()){
    const h=levers[key],side=i%2?1:-1;
    const mount=group(tube,0,h,0);
    mount.rotation.y=thumb[track].includes(key)?pi+side*.29:bass?-1.39:side*1.38;
    const z=height(h);
    rod(mount,silver,[0,0,z-.013],[0,0,z+.012],.017);
    ring(mount,silver,0,0,z+.012,.016,.003);
    const bearing=vec(.032,0,z+.019);
    rod(mount,silver,[.02,0,z-.012],bearing.toArray(),.007);
    const lever=moving(group(mount,...bearing.toArray()));
    drum(lever,silver,0,0,0,.008,.027);
    rod(lever,silver,[0,0,0],[-.031,0,0],.005);
    const pad=ball(lever,silver,-.032,0,.003,.021,.02,.007);
    keys.push((chart,pressure,next,mix)=>{
      const down=(chart?.keys.includes(key)?pressure:0)+(next?.keys.includes(key)?mix:0);
      lever.rotation.y=.47*(1-down);
      pad.light=-.18*down;
    });
  }
  return (note,t,upcoming)=>{
    const chart=note&&woodwind(track,note.pitch);
    const next=upcoming&&woodwind(track,upcoming.pitch);
    const mix=next?smooth(1+(t-upcoming.t)/.059):0;
    const force=note?hold(note,t,.075)*(1-mix):0;
    for(const key of keys)key(chart,force,next,mix);
  };
}

export function winds(rig,stand,seats){
  // The reeds are seen over the raised lid of the piano, so look down on them.
  for(const [name,track,x,width,angle,elevation] of [
    ['Flutes','flutes',-1.66,3.14,-.09,.16],['Clarinets','clarinets',-.378,4.16,.16,.53],
    ['Oboe','oboe',.651,3.92,.19,.53],['Bassoons','bassoons',1.56,4.96,.13,.56]
  ]){
    const bass=track==='bassoons',flute=track==='flutes';
    const d=rig.desk(name,[x,flute?2.72:2.51,-1.47],width,angle,elevation,track);
    const players=[];
    for(const offset of track==='clarinets'?[-.32,.32]:[0]){
      const p=group(rig.root,x+offset,.65,offset<0?-1.99:-1.56);
      stand(p,1.42,.316);
      const g=group(p,0,flute?2.07:1.83,.16);
      g.rotation.z=flute?1.34:bass?-.091:.167;
      g.rotation.x=-.19;
      rod(p,brass,[0,1.41,0],[0,g.position.y,.16],.022);
      const clamp=group(g,0,flute?.501:bass?.882:-.104,0);
      hoop(clamp,brass,0,0,0,bass?.118:layouts[track].r+.01,.006);
      // The brace leaves the leaning post and follows it to the clamp.
      const lean=.16*(g.position.y-.211-1.41)/(g.position.y-1.41);
      rod(p,brass,[0,g.position.y-.211,lean],clamp.position.clone().setZ(-layouts[track].r)
        .applyQuaternion(g.quaternion).add(g.position).toArray(),.012);
      tube(g,track,layouts[track].r);
      players.push(mechanism(g,track));
    }
    const play=seats(players);
    rig.animate.push(t=>play(d.notes,t));
  }
}
