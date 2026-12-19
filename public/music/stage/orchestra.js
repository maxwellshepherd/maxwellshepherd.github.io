import {brassVoice} from './brass.js';
import {winds as windSection} from './winds.js';
import {fiddle,plates} from './strings.js';
import {surface,gold,brass,silver,bronze,dark,black,ivory,oak,walnut,copper} from './materials.js';
import {pi,tau,clamp,vec,group,moving,box,drum,ball,ring,hoop,rod,lathe,glow,shade} from './rig.js';
import {hold,hit,strike,loudest,smooth} from './motion.js';

// Reserve each voice through its release. When two notes form a slur,
// look one mechanical attack ahead so the slide, hand and keys can move
// to their new positions before the next sound reaches the listener.
function seats(players){
  const count=players.length,assigned=new WeakMap();
  const now=new Array(count),ahead=new Array(count);
  function place(notes,t,active){
    active.fill(null);
    // A short overlap connects two samples in the audio engine. Once
    // the next note starts, the same player must continue the phrase.
    // Keep chord tones whose sounding time extends beyond the join.
    const voices=notes.filter(n=>hold(n,t)&&!notes.some(m=>
      m.track===n.track&&m.t>n.t+.05&&m.t<=t&&m.t>=n.t+n.dur-.088))
      .sort((a,b)=>hold(b,t)-hold(a,t)||b.t-a.t||a.pitch-b.pitch).slice(0,count);
    for(const n of voices){
      const i=assigned.get(n);
      if(i!==undefined&&!active[i])active[i]=n;
    }
    for(const n of voices)if(!active.includes(n)){
      const i=active.indexOf(null);
      assigned.set(n,i);active[i]=n;
    }
    const section=voices.filter(n=>!n.track.endsWith('solo'));
    if(section.length)for(let i=0;i<count;i++)active[i]??=section[i%section.length];
  }
  return (notes,t)=>{
    place(notes,t,now);
    place(notes,t+.082,ahead);
    for(let i=0;i<count;i++){
      const next=ahead[i]?.t>t?ahead[i]:null;
      players[i](now[i],t,next);
    }
  };
}
function stand(p,h,r=.39){
  shade(p,0,0,0,4.5*r,3.5*r);
  drum(p,black,0,.069,0,r,.138,r*.83);
  hoop(p,brass,0,.124,0,r*.87,.024);
  drum(p,brass,0,h/2,0,.047,h);
  drum(p,dark,0,h*.33,0,.094,h*.5,.068);
  for(const y of [.21,h*.55,h*.84])drum(p,gold,0,y,0,.103,.056);
  ball(p,gold,0,h,0,.099);
}

export function strings(rig){

  for(const [label,tracks,base,center,dir,positions] of [
    ['Violins','vln_theme vln_solo vln_high vln_pad vln_trem vln_spic vln_pizz',55,[-4.12,1.69,2.38],.28,
      [[-3.44,0,3.18,0.94],[-5.09,0,2.64,0.97],[-3.78,0,1.49,0.96],[-5.54,0,1.14,0.93],[-2.53,0.65,-0.86,0.95],[-2.59,0,0.5,0.91]]],
    ['Violas','vla_pad vla_spic',48,[-4.47,2.34,-1.19],.4,
      [[-4.29,0.65,-0.86,1.04],[-6.02,0.65,-0.91,1.03],[-8.26,0.65,-1.32,1.02],[-3.63,0.65,-2.245,1.04],[-5.38,0.65,-2.25,1.05]]],
    ['Cellos','vc_solo vc_theme vc_pad vc_spic vc_pizz',36,[4.21,1.57,2.39],-.32,
      [[3.52,0,3.26,1.19],[5.38,0,2.12,1.23],[3.855,0,0.55,1.22]]],
    ['Double basses','basses basses_spic',28,[4.76,2.53,-1.39],-.26,
      [[3.92,0.65,-1.34,1.46],[6.42,0.65,-1.58,1.51]]]
  ]){
    const d=rig.desk(label,center,base>=48?4.81:5.54,dir,base===48?.56:base===28?.55:.28,tracks);
    const shape=plates(label);
    const players=positions.map(([x,y,z,s],i)=>{
      const p=group(rig.root,x,y,z),bottom=base>=48?.75:.27;
      p.name=label+" "+(i+1);
      p.rotation.y=base===28?-.17:base===36?-.21:base===48?(i>=3?-.08:.19):.14;
      // Low socket below the end fitting, clear of the arched plates.
      shade(p,0,0,0,1.69,1.42);
      drum(p,black,0,.038,0,.406,.076,.354);
      hoop(p,brass,0,.068,0,.357,.014);
      const g=group(p,0,bottom,0);g.scale.setScalar(s);
      g.rotation.z=base>=48?(i<2&&base===55?-.245:-.161):base===28?.24:.15;
      g.rotation.x=-.16;
      const socket=g.localToWorld(vec(0,base>=48?-.045:-.114,0));
      p.worldToLocal(socket);
      rod(p,brass,[0,.04,0],socket.toArray(),base>=48?.034:.052);
      if(base>=48){
        drum(p,dark,0,.274,0,.077,.375,.049);
        for(const h of [.104,.424,.613])drum(p,gold,0,h,0,.078,.029);
      }
      ball(p,bronze,...socket.toArray(),base>=48?.041:.046);
      return fiddle(g,label,shape,i);
    });
    const play=seats(players);
    rig.animate.push(t=>play(d.notes,t));
  }
}

export function winds(rig){windSection(rig,stand,seats);}

export function brassSection(rig){
  for(const [type,tracks,x,count] of [
    ['Horns','horns horns_chords horns_stac',-4.99,3],['Trumpets','trumpets tpt_stac',-.085,2],
    ['Trombones','trombones tbn_stac',2.53,2],['Tuba','tuba',4.81,1]
  ]){
    const high=x>1;
    const d=rig.desk(type,[x,type==='Tuba'?3.87:3.38,-3.81],count===3?5.66:type==='Tuba'?5.3:3.96,
      type==='Horns'?-.197:x<0?.28:.015,type==='Horns'?.42:high?.407:.27,tracks);
    const players=[];
    for(let i=0;i<count;i++){
      const p=group(rig.root,x+(i-(count-1)/2)*1.52,1.44,-3.98);
      p.name=type+' '+(i+1);
      stand(p,1.57,.5);
      const b=group(p,0,1.91,0);b.rotation.x=-.23;
      if(type==='Trombones'){
        rod(b,brass,[0,-.335,0],[0,-.147,-.184],.031);
        ball(b,bronze,0,-.147,-.184,.052);
      }else{
        rod(p,brass,[0,1.48,0],[0,1.881,.017],.035);
        rod(p,brass,[-.177,1.73,0],[.177,1.73,0],.032);
      }
      players.push(brassVoice(b,type));
    }
    const play=seats(players);
    rig.animate.push(t=>play(d.notes,t));
  }
}

const membrane=surface(0xd5bd9a,.024,.31,5),hammered=surface(0xbf8748,.87,.66,6);
function bars(rig,metal){
  const x=metal?-5.69:6.27,z=metal?5.16:4.73,dir=metal?.361:-.39;
  const d=rig.desk(metal?'Glockenspiel':'Marimba',[x,1.213,z],4.98,dir+.216,.67,metal?'glock':'marimba');
  const p=group(rig.root,x,0,z);p.rotation.y=dir;p.name=d.name;
  shade(p,0,0,0,4.86,2.7);
  for(const x of [-1.432,1.432]){
    for(const z of [-.464,.464]){
      drum(p,dark,x,.5,z,.045,.86);
      for(const y of [.15,.72,.84])drum(p,brass,x,y,z,.052,.054);
      ball(p,black,x,.071,z,.068,.071,.041).name=d.name+" foot";
    }
    box(p,walnut,x,.827,0,.125,.16,1.43);
    rod(p,brass,[x,.188,.465],[x,.188,-.465],.026);
  }
  for(const z of [-.674,.707]){
    box(p,walnut,0,.844,z,3.78,.138,.067);
    box(p,brass,0,.855,z,3.78,.019,.072);
  }
  rod(p,dark,[-1.55,.194,0],[1.55,.194,0],.036);
  const keys=new Map(),first=metal?79:45,last=metal?105:93;
  const natural=m=>![1,3,6,8,10].includes(m%12);
  const pitches=Array.from({length:last-first+1},(_,i)=>first+i);
  const w=3.58/pitches.filter(natural).length;
  const rosewood=surface(0x803112,.04,.62,1);
  let cursor=-1.79;
  for(const pitch of pitches){
    const white=natural(pitch),x=cursor+(white?w*.5:0),z=white?.342:-.302;
    if(white)cursor+=w;
    const u=(pitch-first)/(last-first),len=(metal?.601:.75)-u*.286,y=white?1:1.124;
    const resonator=(metal?.314:.728)*2**(-u*1.68);
    drum(p,metal?dark:brass,x,y-.074-resonator*.5,z,w*.389,resonator);
    drum(p,black,x,y-.073,z,w*.335,.004);
    for(const h of [0,resonator-.022])hoop(p,gold,x,y-.083-h,z,w*.391,.006);
    const bar=moving(group(p,x,y,z));
    bar.name=d.name+' bar '+pitch;
    box(bar,metal?dark:walnut,0,-.012,0,.947*w,.052,len);
    const face=box(bar,metal?silver:rosewood,0,.02,0,.943*w,.022,len-.006);
    for(const s of [-1,1]){
      ball(bar,brass,0,.031,s*len*.277,.009,.004,.009);
      drum(p,black,x+w*.5,y-.077,z+s*len*.277,.009,.143);
    }
    keys.set(pitch,{bar,face,x,y,z,down:0});
  }
  d.bars={keys,dir};
  mallets(rig,p,d,keys,metal);
}

// Two wrist assemblies travel on opposite rails. The shaft has a fixed
// length. Solve back from the bar surface to the moving wrist on every
// frame so the centre of the head stays exactly one radius above contact.
function mallets(rig,p,d,keys,metal){
  d.lead=1.2; // Both destinations must be known before a wrist leaves its bar.
  const r=metal?.037:.053,shaft=.637,rail=1.173;
  const yarn=metal?surface(0x342725,.24,.69):surface(0xeee0c1,.018,.29,5);
  const hands=[-1,1].map(side=>{
    const z=rail*side;
    for(const x of [-1.835,1.835]){
      rod(p,brass,[x,.807,.673*side],[x,.856,z],.028);
      ball(p,bronze,x,.856,z,.046);
    }
    for(const y of [.835,.893])rod(p,silver,[-1.845,y,z],[1.845,y,z],.014);
    const cab=moving(group(p,0,.861,z));
    cab.name=d.name+' carriage';
    box(cab,bronze,0,0,0,.19,.132,.093);
    for(const x of [-.063,.063])for(const y of [-.03,.03]){
      ball(cab,brass,x,y,.047*side,.019);
    }
    drum(cab,dark,0,.151,0,.044,.247);
    drum(cab,brass,0,.268,0,.052,.041);
    const post=drum(cab,silver,0,0,0,.027,.3);
    const elbow=group(cab);
    ball(elbow,bronze,0,0,0,.05);
    const slide=rod(elbow,brass,[0,0,0],[0,0,1],.019);
    const wrist=group(elbow);
    ball(wrist,dark,0,0,0,.055);
    for(const x of [-.054,.054])ring(wrist,gold,x,0,0,.03,.008).rotation.y=pi/2;
    const stick=group(wrist);
    rod(stick,oak,[0,0,.072*side],[0,0,-shaft*side],.019,.011);
    for(let j=0;j<5;j++)rod(stick,j%2?walnut:brass,[0,0,-(.054+j*.022)*side],[0,0,-(.073+j*.022)*side],.021);
    const head=ball(stick,yarn,0,0,-shaft*side,r);
    head.name=d.name+' mallet';
    if(!metal)for(let j=-2;j<=2;j++)ring(stick,yarn,0,0,-shaft*side+j*.013,Math.sqrt(r*r-(j*.013)**2),.0021);
    const home={x:side*.52,z:side*.312,y:1.18,down:0};
    return {side,home,play(x,y,z,air){
      const pitch=.525-.533*air;
      cab.position.x=x;
      elbow.position.y=y+.031+r+air*.344+shaft*Math.sin(pitch)-cab.position.y;
      post.position.y=.5*(elbow.position.y+.27);
      post.scale.y=elbow.position.y-.27;
      wrist.position.z=z+side*shaft*Math.cos(pitch)-side*rail;
      slide.scale.y=Math.max(.001,Math.abs(wrist.position.z));
      slide.position.z=wrist.position.z*.5;
      stick.rotation.x=-side*pitch;
    }};
  });
  // Remember assignments as the scheduling window moves past each note.
  // A repeated pitch alternates hands too. Ringing tails never delay travel.
  const handOf=new WeakMap();
  let turn=0;
  rig.animate.push(t=>{
    const prev=[null,null],next=[null,null];
    for(const key of keys.values())key.face.light=key.down=0;
    for(const n of d.notes.slice().sort((a,b)=>a.t-b.t||a.pitch-b.pitch)){
      const key=keys.get(n.pitch);
      if(!key)continue;
      if(!handOf.has(n)){handOf.set(n,turn);turn=1-turn;}
      const i=handOf.get(n);
      if(n.t<=t)prev[i]=n;
      else next[i]??=n;
      key.down=Math.max(key.down,.006*strike(n,t));
      key.face.light=Math.min(key.face.light,-.34*hit(n,t)*n.dyn);
    }
    for(const key of keys.values())key.bar.position.y=key.y-key.down;
    for(const [i,{play,home,side}] of hands.entries()){
      const a=prev[i],b=next[i];
      const age=a?t-a.t:Infinity,wait=b?b.t-t:Infinity;
      let from=a?keys.get(a.pitch):home,to=b?keys.get(b.pitch):home;
      let blend;
      if(age+wait<1.17)blend=smooth((age-.062)/Math.max(.04,age+wait-.153));
      else if(age<.56){to=home;blend=smooth((age-.126)/.434);}
      else{from=home;blend=smooth(1-(wait-.109)/.489);}
      const mix=k=>from[k]+blend*(to[k]-from[k]);
      const impact=Math.max(a?1-smooth(age/.142):0,b?1-smooth(wait/.146):0);
      const swing=4*blend*(1-blend);
      const air=(1-impact)*(.79+.19*swing);
      play(mix('x'),mix('y')-mix('down')+.047*swing,mix('z')+side*.106*air,air);
    }
  });
}

function kettle(p,r,shell){
  shade(p,0,0,0,3*r,2.4*r);
  for(const x of [-1,1])rod(p,dark,[x*r,.02,0],[x*r*.77,.96,0],.036);
  const timp=shell===dark;
  if(timp)lathe(p,copper,0,0,0,[[0,.331],[r*.33,.4],[r*.57,.52],[r*.82,.718],
    [r*.96,.94],[r,1.15],[r,1.4],[0,1.39]]);
  if(timp){
    for(const side of [-1,1]){
      rod(p,black,[0,.31,0],[side*r,.054,0],.044);
      ball(p,black,side*r,.065,0,.062);
    }
    rod(p,brass,[0,.32,0],[0,.064,r],.031);
    box(p,dark,0,.094,r,.166,.061,.314).rotation.x=.31;
  }else{
    drum(p,walnut,0,1.109,0,r,.62);
    for(const h of [.807,.852,1.16])hoop(p,silver,0,h,0,r,.022);
    drum(p,membrane,0,.796,0,r,.011);
    for(let i=-4;i<=4;i++)rod(p,silver,[-r,.787,i*.021],[r,.787,i*.021],.003);
  }
  for(const y of [1.25,1.38])hoop(p,brass,0,y,0,r,.021);
  drum(p,shell,0,1.41,0,r,.152);
  const skin=moving(drum(p,membrane,0,1.498,0,r*.96,.021));
  hoop(p,silver,0,1.521,0,r,.034);
  for(let i=0;i<9;i++){
    const a=i*tau/9;
    const lug=group(p,Math.sin(a)*r,0,Math.cos(a)*r);
    drum(lug,silver,0,timp?1.32:1.165,0,.017,timp?.362:.686);
    drum(lug,dark,0,1.223,0,.043,.167);
    drum(lug,silver,0,1.146,0,.037,.061);
    drum(lug,silver,0,1.505,0,.038,.066);
    box(lug,brass,0,1.546,0,.036,.024,.036);
  }
  const sticks=[];
  // Clamp the supports to the outside of the shell and give the shaft
  // room to clear the rim when the mallet touches the head.
  const reach=r*.98,radius=timp?.082:.039;
  const contact=Math.asin((1.704-1.5085-radius)/reach);
  for(const s of [-1,1]){
    const x=s*.57*r,z=-.982*r;
    rod(p,brass,[s*.508*r,1.372,-.864*r],[x,1.413,z],.029);
    rod(p,brass,[x,1.413,z],[x,1.704,z],.026);
    ball(p,dark,x,1.704,z,.059);
    const m=moving(group(p,x,1.704,z));
    rod(m,oak,[0,0,0],[-s*.28*r,0,reach],.022);
    ball(m,timp?ivory:oak,-s*.28*r,0,reach,radius);
    sticks.push(m);
  }
  const light=moving(glow(p,0xffad44,0,1.62,0,1.74,0));
  return (notes,t)=>{
    let level=0;
    sticks.forEach((s,i)=>{
      let down=0;
      for(const n of notes){
        if(n.track==='timp_roll'||Math.floor(n.t*5)%2===i)down=Math.max(down,strike(n,t,i));
      }
      level=Math.max(level,down);
      s.rotation.x=-.667+(.667+contact)*down;
    });
    light.light=level*.24;skin.light=-level*.085;
  };
}

function concertDrum(p){
  shade(p,0,0,0,3,2);
  const q=group(p,0,1.31,0);
  q.rotation.x=-.34;
  const shell=drum(q,walnut,0,0,0,.891,.785);
  shell.rotation.x=pi/2;
  const head=moving(ball(q,membrane,0,0,.397,.861,.861,.016));
  for(const z of [-.39,.39]){
    ring(q,oak,0,0,z,.896,.062);
    ring(q,gold,0,0,z,.858,.022);
  }
  for(let j=0;j<14;j++){
    const a=j*tau/14,x=Math.sin(a)*.913,y=Math.cos(a)*.913;
    rod(q,silver,[x,y,-.391],[x,y,.391],.018);
    ball(q,brass,x,y,.361,.046);
  }
  for(const s of [-1,1]){
    rod(p,dark,[s*.88,.037,0],[s*.91,1.361,0],.052);
    rod(p,silver,[s*.87,.057,-.51],[s*.87,.057,.51],.045);
    ball(p,gold,s*.91,1.31,0,.081);
  }
  rod(q,brass,[0,-.894,.412],[0,-.894,.829],.036);
  const mallet=moving(group(q,0,-.89,.829));
  rod(mallet,oak,[0,0,0],[0,.906,0],.044);
  ball(mallet,ivory,0,.906,0,.14);
  const aura=moving(glow(q,0xff9944,0,0,.448,2.26,0));
  return (notes,t)=>{
    const down=notes.reduce((v,n)=>Math.max(v,strike(n,t)),0);
    mallet.rotation.x=.452-.779*down;
    head.position.z=.397-.027*down;
    aura.light=.4*down;
  };
}

export function percussion(rig){
  bars(rig,false);bars(rig,true);
  const d=rig.desk('Timpani',[7.32,1.41,1.646],5.1,-.58,.59,'timpani timp_roll');
  const set=group(rig.root,7.57,0,1.736);set.rotation.y=-.88;
  const drums=[-1,0,1].map(i=>kettle(group(set,i*1.43,0,-i*i*.58),.684-.066*i,dark));
  const tenor=rig.desk('Drums',[7.88,2.92,-3.89],5.46,.075,.56,'bd_p bd_f drum_p drum_f drum_hi');
  const toms=[0,1,2].map(i=>{
    const g=group(rig.root,[6.46,8.15,9.39][i],1.44,-3.98);
    if(i===0)return concertDrum(g);
    return kettle(g,.69-.077*i,walnut);
  });
  const metal=rig.desk('Cymbals & gong',[-8.32,3.34,-3.54],4.77,.51,.27,'cym_roll crash gong');
  const c=group(rig.root,-8.32,1.44,-3.69);
  stand(c,2.25,.61);
  const gong=moving(group(c,0,1.9,.05));
  const gongFace=lathe(gong,hammered,0,0,0,[[0,.202],[.093,.195],[.181,.17],[.21,.121],
    [.236,.084],[.34,.066],[.56,.018],[.836,.009],[.965,.028],[1.039,.061],[1.11,.082],[1.141,.062],[1.146,-.116]]);
  gongFace.rotation.x=pi/2;
  for(const r of [.233,.247,.261,.277,.987,1.006,1.094])ring(gong,bronze,0,0,r<.3?.077:r<1.05?.045:.08,r,.007);
  for(const sign of [-1,1]){
    const x=sign*1.22;
    drum(c,dark,x,1.724,-.112,.046,3.428);
    rod(c,brass,[x,.057,-.488],[x,.057,.271],.043);
    rod(c,black,[sign*.577,3.43,-.112],[sign*.537,2.858,.095],.016);
  }
  rod(c,brass,[-1.308,3.439,-.112],[1.308,3.439,-.112],.054);
  stand(group(c,1.25,0,.79),2.16);
  const cym=moving(group(c,1.25,2.16,.79));
  lathe(cym,hammered,0,0,0,[[.02,.15],[.1,.134],[.18,.075],[.38,.041],[.695,0],[.695,-.012]]);
  drum(cym,black,0,.154,0,.051,.096);
  const beaters=[-1,1].map(side=>{
    const x=1.25+side*.49;
    rod(c,brass,[1.25,1.65,.79],[x,1.726,1.594],.027);
    rod(c,brass,[x,1.726,1.594],[x,2.35,1.594],.027);
    ball(c,brass,x,2.35,1.594,.052);
    const arm=moving(group(c,x,2.35,1.594));
    rod(arm,oak,[0,0,0],[0,0,-.736],.021);
    ball(arm,ivory,0,0,-.736,.083);
    return arm;
  });
  rod(c,brass,[0,.152,0],[.019,1.26,.61],.037);
  ball(c,brass,.019,1.26,.61,.071);
  const beater=moving(group(c,.019,1.26,.61));
  rod(beater,oak,[0,0,0],[0,.66,0],.036);
  ball(beater,black,0,.66,0,.16);
  rig.animate.push(t=>{
    drums.forEach((f,i)=>f(d.notes.filter(n=>clamp(Math.floor((n.pitch-30)/5),0,2)===i),t));
    toms.forEach((f,i)=>f(tenor.notes.filter(n=>(n.track.startsWith('bd')?0:n.track==='drum_hi'?2:1)===i),t));
    const crash=metal.notes.findLast(n=>n.track!=='gong'&&n.t<=t);
    const note=metal.notes.findLast(n=>n.track==='gong');
    cym.rotation.x=.11+(crash?.27*Math.sin((t-crash.t)*32)*hold(crash,t,.65):0);
    const contact=Math.asin((2.16+.026+.083-.077*Math.tan(cym.rotation.x)-2.35)/.736);
    beaters.forEach((arm,hand)=>{
      let down=0;
      for(const n of metal.notes)if(n.track!=='gong')down=Math.max(down,strike(n,t,hand));
      arm.rotation.x=.59+(contact-.59)*down;
    });
    cym.children[0].light=-.24*loudest(metal.notes,t);
    gong.rotation.x=note?.13*Math.sin((t-note.t)*17)*hit(note,t,3):0;
    beater.rotation.x=note?-.31*strike(note,t):0;
  });
}
