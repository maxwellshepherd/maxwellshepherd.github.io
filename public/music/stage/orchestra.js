import {brassVoice} from './brass.js';
import {winds as windSection} from './winds.js';
import {fiddle,plates} from './strings.js';
import {surface,gold,brass,silver,bronze,dark,black,ivory,oak,walnut,copper} from './materials.js';
import * as T from '../vendor/three.module.min.js';
import {pi,tau,clamp,vec,group,moving,box,drum,ball,ring,hoop,rod,lathe,carve,bend,glow,shade} from './rig.js';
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
const iron=surface(0x1b1a1e,.35,.6,3);
function stand(p,h,r=.39){
  shade(p,0,0,0,4.5*r,3.5*r);
  // A cast iron foot with a soft ogee, and a column turned from one
  // length of brass. Cove, bead and fillet repeat at each joint.
  lathe(p,iron,0,0,0,[[0,.092],[r*.2,.09],[r*.34,.077],[r*.62,.063],[r*.82,.055],[r*.93,.044],
    [r*.985,.028],[r,.014],[r*.99,0],[0,0]]);
  hoop(p,brass,0,.06,0,r*.79,.011);
  const collar=(y,w)=>[[w,y-.05],[w+.018,y-.04],[w+.021,y-.03],[w+.007,y-.022],[w+.031,y-.009],
    [w+.036,y+.002],[w+.029,y+.013],[w+.007,y+.024],[w+.012,y+.034],[w,y+.044]];
  lathe(p,brass,0,0,0,[[.12,.078],[.114,.097],[.085,.115],[.061,.152],...collar(.226,.05),
    [.056,h*.36],...collar(h*.55,.045),[.037,h*.68],...collar(h*.86,.036),[.034,h-.05],[.055,h-.032],[0,h-.02]]);
  ball(p,brass,0,h,0,.06);
}

export function strings(rig){

  for(const [label,tracks,base,center,dir,positions] of [
    ['Violins','vln_theme vln_solo vln_high vln_pad vln_trem vln_spic vln_pizz',55,[-3.95,1.8,2.38],.36,
      [[-3.774,0,2.471,0.72,-0.486],[-5.163,0,2.607,0.74,0.028],[-3.798,0,1.346,0.73,0.12],[-5.946,0,0.503,0.71,-0.142],[-2.415,0.65,-0.807,0.73,0.185],[-2.473,0,0.332,0.70,0.182]]],
    ['Violas','vla_pad vla_spic',48,[-4.55,2.66,-1.19],.4,
      [[-4.554,0.65,-0.77,0.84,-0.031],[-6.553,0.65,-0.891,0.83,0.6],[-8.401,0.65,-1.407,0.83,0.095],[-3.043,0.65,-2.098,0.84,-0.121],[-5.512,0.65,-1.986,0.85,0.007]]],
    ['Cellos','vc_solo vc_theme vc_pad vc_spic vc_pizz',36,[4.3,1.86,2.2],-.3,
      [[3.064,0,3.509,1.39,-0.142],[3.725,0,1.896,1.44,-0.103],[3.658,0,0.268,1.43,-0.091]]],
    ['Double basses','basses basses_spic',28,[5.35,2.95,-1.5],-.12,
      [[3.73,0.65,-1.825,1.91,0.175],[7.185,0.65,-1.277,1.98,-0.426]]]
  ]){
    const d=rig.desk(label,center,{55:4.9,48:4.6,36:6.1,28:7.4}[base],dir,base===48?.33:base===28?.3:.28,tracks);
    const shape=plates(label);
    const players=positions.map(([x,y,z,s,turn],i)=>{
      // Nobody shares a posture. The seats and turns above were placed so
      // that no bow can reach a neighbour. See tests/clearance.mjs.
      const sway=k=>Math.sin(i*k+base*.37);
      const p=group(rig.root,x,y,z);
      // Small instruments stand at playing height, large ones on a short pin.
      const bottom=base>=48?1.24+.31*Math.sin(i*2.7+base):base===28?.4:.32,foot=base===28?1.3:base===36?1.1:1;
      p.name=label+" "+(i+1);
      p.rotation.y=turn;
      // Low socket below the end fitting, clear of the arched plates.
      shade(p,0,0,0,1.69*foot,1.42*foot);
      // Some fold flat for the van. The rest have a heavy cast foot.
      const folding=base>=48&&i%3===1;
      if(folding){
        for(let j=0;j<3;j++){
          const a=.5+i+j*tau/3,s=Math.sin(a),c=Math.cos(a);
          rod(p,iron,[s*.035,.335,c*.035],[s*.375,.022,c*.375],.0125);
          rod(p,iron,[s*.035,.1,c*.035],[s*.2,.183,c*.2],.008);
          ball(p,black,s*.38,.02,c*.38,.021,.02,.021);
        }
        drum(p,iron,0,.335,0,.05,.05);drum(p,iron,0,.1,0,.045,.035);
      }else lathe(p,iron,0,0,0,[[0,.082],[.09,.08],[.15,.068],[.262,.056],[.338,.049],[.378,.039],[.4,.025],[.406,.012],[.402,0],[0,0]].map(([r,h])=>[r*foot,h]));
      // Stands were bought over many years, some in brass, some in nickel or
      // plain blackened steel.
      const metal=[brass,iron,bronze,silver][(i*3+label.length)%4];
      if(metal!==iron&&!folding)hoop(p,metal,0,.053,0,.312*foot,.009);
      const g=group(p,0,bottom,0);g.scale.set(s*(1+.035*sway(3.3)),s*(1+.032*sway(5.9)),s);
      g.rotation.z=base>=48?(i<2&&base===55?-.245:-.161):base===28?.24:.15;
      g.rotation.z+=(base>=48?.25:.11)*sway(4.7);
      g.rotation.x=-.16+(base>=48?.16:.06)*sway(1.9);
      const socket=g.localToWorld(vec(0,base>=48?-.045:-.114,0));
      p.worldToLocal(socket);
      rod(p,metal,[0,.04,0],socket.toArray(),base>=48?.034:.052);
      if(folding){
        drum(p,metal,0,.57,0,.047,.06);
        rod(p,silver,[.04,.57,0],[.105,.57,0],.011);ball(p,black,.115,.57,0,.024);
      }else if(base>=48&&metal===iron){
        // A plain tube with a clamp.
        drum(p,iron,0,.33,0,.043,.52);
        drum(p,iron,0,.57,0,.056,.07);
        rod(p,silver,[.05,.57,0],[.115,.57,0],.012);ball(p,black,.125,.57,0,.026);
      }else if(base>=48){
        lathe(p,metal,0,0,0,[[.1,.07],[.094,.088],[.069,.104],[.05,.137],[.046,.19],[.066,.204],[.071,.216],
          [.063,.23],[.045,.242],[.052,.3],[.047,.42],[.062,.434],[.068,.447],[.06,.461],[.042,.474],[.037,.56],
          [.051,.59],[.05,.606],[0,.612]]);
      }
      ball(p,bronze,...socket.toArray(),base>=48?.041:.046);
      return fiddle(g,label,shape[i%shape.length],i,metal);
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
    const d=rig.desk(type,[x,type==='Tuba'?3.87:type==='Horns'?3.48:3.38,-3.81],count===3?5.1:type==='Tuba'?5.3:3.96,
      type==='Horns'?-.197:x<0?.28:type==='Trombones'?-.79:.015,type==='Horns'?.42:type==='Trombones'?.52:high?.407:.27,tracks);
    const players=[];
    for(let i=0;i<count;i++){
      const p=group(rig.root,x+(i-(count-1)/2)*1.52,1.44,-3.98+.05*Math.sin(i*2.9+x));
      p.rotation.y=(type==='Horns'?.2:.1)*Math.sin(i*2.6+x*1.7);
      p.name=type+' '+(i+1);
      const horn=type==='Horns';
      stand(p,horn?1.3:1.57,.5);
      const b=group(p,0,1.91,0);b.rotation.x=-.23;
      if(horn){
        // Each player left the horn leaning a little their own way. It
        // turns about the clamp, so the stand still holds it.
        // A double horn is about 60 cm long, bell and mouthpiece included.
        const grip=new T.Vector3(0,-.47,-.02),size=.8,held=grip.clone().applyEuler(b.rotation).add(b.position);
        b.rotation.set(-.23+[.03,-.07,.05][i],[.05,-.12,.1][i],[.09,-.13,.05][i]);
        b.scale.setScalar(size);
        b.position.copy(held).sub(grip.multiplyScalar(size).applyEuler(b.rotation));
      }
      if(type==='Trombones'){
        rod(b,brass,[0,-.335,0],[0,-.147,-.184],.031);
        ball(b,bronze,0,-.147,-.184,.052);
      }else if(horn){
        // Clamp the lowest tube of the wrap, below the open coils.
        rod(p,brass,[0,1.27,0],[0,1.393,.1],.035);
        rod(b,bronze,[-.045,-.47,-.02],[.045,-.47,-.02],.072);
        ball(p,bronze,0,1.39,.1,.045);
      }else{
        rod(p,brass,[0,1.48,0],[0,1.881,.017],.035);
        // The tuba also rests against a crossbar between its inner tubes.
        if(type==='Tuba')rod(p,brass,[-.177,1.73,0],[.177,1.73,0],.032);
      }
      players.push(brassVoice(b,type,i));
    }
    const play=seats(players);
    rig.animate.push(t=>play(d.notes,t));
  }
}

const felt=surface(0xc4b698,.01,.1,5),seam=surface(0x7d7057,0,.1,5);
const membrane=surface(0xb89c74,.01,.47,5),hammered=surface(0xc08a4a,.9,.72,6),flesh=surface(0x8d7450,.01,.4,5);
function bars(rig,metal){
  const x=metal?-5.69:6.27,z=metal?5.16:4.73,dir=metal?.361:-.39;
  // Bars lie near waist height. Everything but the legs is measured from
  // the frame.
  const rise=.5;
  const d=rig.desk(metal?'Glockenspiel':'Marimba',[x,1.213+rise,z],metal?3.5:4.98,dir+.216,.62,metal?'glock':'marimba');
  const p=group(rig.root,x,rise,z);p.rotation.y=dir;p.name=d.name;
  // Steel bars are under 5 cm wide, so their frame is far shorter.
  const end=metal?1.02:1.845;
  shade(p,0,-rise,0,2*end+1.17,2.7);
  for(const x of [-end,end]){
    for(const z of [-.464,.464]){
      // The legs splay inwards, so their feet stay on the round riser.
      const leg=y=>[x*(.776+.224*clamp((y+rise-.071)/(.709+rise))),y,z];
      rod(p,dark,leg(.071-rise),leg(.79),.045);
      for(const y of [.15-rise,.7])rod(p,brass,leg(y-.027),leg(y+.027),.052);
      ball(p,black,x*.776,.071-rise,z,.068,.071,.041).name=d.name+" foot";
    }
    box(p,walnut,x,.827,0,.125,.16,1.43);
    rod(p,brass,[x*.795,.188-rise,.465],[x*.795,.188-rise,-.465],.026);
  }
  for(const z of [-.674,.707]){
    box(p,walnut,0,.844,z,2*end+.13,.138,.067);
    box(p,brass,0,.855,z,2*end+.13,.019,.072);
  }
  rod(p,dark,[-end*.795,.188-rise,0],[end*.795,.188-rise,0],.036);
  const keys=new Map(),first=metal?79:45,last=metal?105:93;
  const natural=m=>![1,3,6,8,10].includes(m%12);
  const pitches=Array.from({length:last-first+1},(_,i)=>first+i);
  const w=(2*end-.11)/pitches.filter(natural).length;
  // No two bars are cut from the same piece, polished alike or perfectly
  // level, so each one catches the room a little differently.
  const vary=(pitch,k)=>{const v=Math.sin(pitch*k)*43758.5;return v-Math.floor(v)-.5;};
  const finish=pitch=>{
    const tone=1+vary(pitch,12.9)*(metal?.1:.42),warm=1+vary(pitch,7.3)*(metal?.03:.14);
    const [r,g,b]=(metal?[182,178,168]:[112,62,41]).map((c,i)=>Math.min(255,Math.round(c*tone*[warm,1,2-warm][i])));
    return metal?surface(r<<16|g<<8|b,.93,.8+.08*vary(pitch,3.7),.1):surface(r<<16|g<<8|b,.03,.66+.12*vary(pitch,3.7),1.2);
  };
  const node=metal?.36:.277,rows=[[],[]];
  let cursor=.055-end;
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
    // Steel plates lie on a felted frame. A rosewood bar is one thick piece.
    if(metal)box(bar,dark,0,-.012,0,.947*w,.052,len);
    const face=metal?box(bar,finish(pitch),0,.02,0,.943*w,.022,len-.006)
      :box(bar,finish(pitch),0,.007,0,.89*w,.048,len);
    face.name='Striking face';
    face.rotation.set(vary(pitch,5.1)*.026,0,vary(pitch,9.7)*.05);
    for(const s of [-1,1]){
      if(metal)ball(bar,brass,0,.031,s*len*node,.009,.004,.009);
      drum(p,black,x+w*.5,y-.077,z+s*len*node,.009,.143);
    }
    rows[white?0:1].push([x+w*.5,len*node]);
    keys.set(pitch,{bar,face,x,y,z,down:0});
  }
  // Two converging rails carry the posts of each row. A pair of strips
  // holds its resonators. The upper row stands on blocks at both ends.
  rows.forEach((posts,upper)=>{
    const [x0,a]=posts[0],[x1,b]=posts.at(-1),z=upper?-.302:.342,y=upper?.969:.845;
    const reach=x=>a+(b-a)*(x-x0)/(x1-x0);
    for(const s of [-1,1]){
      // One cord runs through every bar of the row and rests on the posts.
      if(!metal)rod(p,ivory,[x0-w,y+(upper?.157:.155),z+s*reach(x0-w)],[x1,y+(upper?.157:.155),z+s*reach(x1)],.0065);
      rod(p,dark,[-end,y,z+s*reach(-end)],[end,y,z+s*reach(end)],.012);
      box(p,brass,0,y+.02,z+s*w*.389,2*end,.026,.007);
      if(upper)box(p,walnut,s*end,.951,z,.08,.106,2*reach(s*end)+.07);
    }
  });
  d.bars={keys,dir};
  mallets(rig,p,d,keys,metal,end);
}

// Two wrist assemblies travel on opposite rails. The shaft has a fixed
// length. Solve back from the bar surface to the moving wrist on every
// frame so the centre of the head stays exactly one radius above contact.
function mallets(rig,p,d,keys,metal,end){
  d.lead=1.2; // Both destinations must be known before a wrist leaves its bar.
  const r=metal?.037:.053,shaft=.637,rail=1.173;
  const yarn=metal?surface(0x342725,.24,.69):surface(0x7c3a30,.01,.12,5);
  const hands=[-1,1].map(side=>{
    const z=rail*side;
    for(const x of [.01-end,end-.01]){
      rod(p,brass,[x,.807,.673*side],[x,.856,z],.028);
      ball(p,bronze,x,.856,z,.046);
    }
    for(const y of [.835,.893])rod(p,silver,[-end,y,z],[end,y,z],.014);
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
  const timp=shell===dark;
  // Three legs. The timpani keep the front clear for the tuning pedal.
  for(const a of timp?[pi/2,pi,-pi/2]:[0,tau/3,-tau/3]){
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    rod(p,dark,[x,.02,z],[x*.77,.96,z*.77],.036);
    ball(p,black,x,.036,z,.05,.036,.05);
    if(timp)rod(p,black,[0,.31,0],[x,.054,z],.044);
  }
  if(timp)lathe(p,{...copper,grain:.4},0,0,0,[[0,.331],[r*.33,.4],[r*.57,.52],[r*.82,.718],
    [r*.96,.94],[r,1.15],[r*.985,1.27],[r*.98,1.4],[0,1.39]]);
  if(timp){
    rod(p,brass,[0,.32,0],[0,.064,r],.031);
    // The skin is thinner and darker where it turns down over the shell,
    // with a faint crease along the bearing edge.
    lathe(p,surface(0xb4935f,.02,.3,5),0,0,0,[[r*.952,1.5095],[r*.905,1.5098],[r*.9,1.5088]]);
    hoop(p,surface(0x8f7148,.02,.26,5),0,1.5088,0,r*.902,.0022);
    // A cast hub carries the legs, the pull rod and the pedal beam.
    lathe(p,iron,0,0,0,[[0,.2],[.05,.2],[.062,.215],[.066,.26],[.098,.29],[.105,.33],[.09,.36],[0,.37]]);
    for(let i=0;i<6;i++)ball(p,silver,.083*Math.sin(i*tau/6),.297,.083*Math.cos(i*tau/6),.009);
    rod(p,silver,[0,.06,r*.62],[0,.35,r*.3],.009);
    // A hinged foot plate, waisted like a shoe, with rubber treads, a
    // polished rim and a heel stop.
    const pedal=group(p,0,.094,r);pedal.rotation.x=.31;
    const sole=(w,l)=>{
      const s=new T.Shape();
      s.moveTo(-w*.8,-l);s.quadraticCurveTo(0,-l*1.16,w*.8,-l);
      s.bezierCurveTo(w*1.12,-l*.6,w*.8,-l*.1,w*.82,l*.15);s.bezierCurveTo(w*.86,l*.6,w*.98,l*.8,w*.72,l);
      s.quadraticCurveTo(0,l*1.13,-w*.72,l);
      s.bezierCurveTo(-w*.98,l*.8,-w*.86,l*.6,-w*.82,l*.15);s.bezierCurveTo(-w*.8,-l*.1,-w*1.12,-l*.6,-w*.8,-l);
      return s;
    };
    carve(pedal,silver,0,.006,0,sole(.096,.158),.014,.005).rotation.x=pi/2;
    carve(pedal,black,0,.02,0,sole(.083,.145),.012,.003).rotation.x=pi/2;
    for(let i=0;i<9;i++)rod(pedal,iron,[-.058,.022,-.112+i*.028],[.058,.022,-.112+i*.028],.0055);
    bend(pedal,silver,[[-.06,.012,.15],[-.05,.052,.168],[0,.06,.176],[.05,.052,.168],[.06,.012,.15]],.0085,24);
    rod(p,silver,[-.112,.052,r-.13],[.112,.052,r-.13],.013);
    for(const s of [-1,1]){
      rod(p,iron,[s*.1,.004,r-.13],[s*.1,.056,r-.13],.026,.019);
      ball(p,silver,s*.115,.052,r-.13,.018);
    }
  }else{
    drum(p,walnut,0,1.109,0,r,.62);
    for(const h of [.807,.852,1.16])hoop(p,silver,0,h,0,r,.022);
    drum(p,membrane,0,.796,0,r,.011);
    for(let i=-4;i<=4;i++)rod(p,silver,[-r,.787,i*.021],[r,.787,i*.021],.003);
  }
  if(timp){
    // One rolled strut ring takes the pull of the rods.
    hoop(p,iron,0,1.25,0,r*1.004,.026);hoop(p,silver,0,1.395,0,r*.996,.011);
  }else for(const y of [1.25,1.38])hoop(p,brass,0,y,0,r,.021);
  drum(p,shell,0,1.41,0,r,.152);
  // Heads get replaced one at a time, so no two have yellowed alike.
  const hide=timp?surface(r>.67?0xaa9270:r<.6?0xae9773:0xb2a283,.01,.66,5.2):membrane;
  const skin=moving(drum(p,hide,0,1.498,0,r*.96,.021));
  // A kettledrum's hoop is flat steel on edge, a hand drum's is rolled.
  if(timp)lathe(p,silver,0,0,0,[[r*.968,1.499],[r*.968,1.546],[r*.972,1.551],[r+.02,1.551],[r+.025,1.546],
    [r+.025,1.532],[r+.013,1.527],[r+.013,1.494],[r+.009,1.49],[r*.975,1.49]]);
  else hoop(p,silver,0,1.521,0,r,.034);
  // The skin turns down over the bearing edge and tucks round its hoop.
  hoop(p,flesh,0,1.505,0,r*.952,.009);
  hoop(p,black,0,1.506,0,r*.968,.008);
  for(let i=0;i<9;i++){
    const a=i*tau/9;
    const lug=group(p,Math.sin(a)*r,0,Math.cos(a)*r);
    drum(lug,silver,0,timp?1.32:1.165,0,.017,timp?.362:.686);
    drum(lug,dark,0,1.223,0,.043,.167);
    drum(lug,silver,0,1.146,0,.037,.061);
    if(timp){
      // The tuning bolt drops through an ear on the hoop, under a square head.
      const x=.021*Math.sin(a),z=.021*Math.cos(a);
      box(lug,silver,x,1.512,z,.062,.03,.05).rotation.y=a;
      drum(lug,dark,x,1.53,z,.019,.008);
      box(lug,silver,x,1.544,z,.02,.024,.02).rotation.y=a+i*.7;
    }else{
      drum(lug,silver,0,1.505,0,.038,.066);
      box(lug,brass,0,1.546,0,.036,.024,.036);
    }
  }
  const sticks=[];
  // The last player to touch them left every pair at a different height.
  const idle=s=>.667+.17*Math.sin(r*71+s*2.1);
  // Clamp the supports to the outside of the shell and give the shaft
  // room to clear the rim when the mallet touches the head.
  // Timpani speak best struck about a third of the way in from the rim.
  const inward=timp?.17:.28,reach=r*(timp?.6:.98),radius=timp?.082:.039;
  const contact=Math.asin((1.704-1.5085-radius)/reach);
  for(const s of [-1,1]){
    const x=s*.57*r,z=-.982*r;
    rod(p,brass,[s*.508*r,1.372,-.864*r],[x,1.413,z],.029);
    rod(p,brass,[x,1.413,z],[x,1.704,z],.026);
    // The shaft swings on a bolt between two cheeks at the top of the post.
    rod(p,iron,[x-.036,1.704,z],[x+.036,1.704,z],.027);
    for(const q of [-1,1]){
      rod(p,brass,[x+q*.034,1.704,z],[x+q*.044,1.704,z],.036);
      rod(p,silver,[x+q*.044,1.704,z],[x+q*.053,1.704,z],.016);
    }
    const m=moving(group(p,x,1.704,z));
    rod(m,oak,[0,0,0],[-s*inward*r,0,reach],.022);
    ball(m,timp?felt:oak,-s*inward*r,0,reach,radius,radius,timp?radius*.76:radius);
    if(timp){
      // Felt sewn over a cork core, gathered at the shaft.
      const head=group(m,-s*inward*r,0,reach);
      ring(head,seam,0,0,0,radius*1.003,.0035);
      ring(head,seam,0,0,-radius*.62,radius*.56,.007);
      rod(head,brass,[0,0,-radius*1.2],[0,0,-radius*.88],.03);
    }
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
      const up=idle(i);
      s.rotation.x=-up+(up+contact)*down;
    });
    light.light=level*.24;skin.light=-level*.085;
  };
}

const bentwood=surface(0xa5653a,.05,.52,1.3);
function concertDrum(p){
  shade(p,0,0,0,3,2);
  const q=group(p,0,1.31,0);
  q.rotation.x=-.34;
  const shell=drum(q,walnut,0,0,0,.891,.785);
  shell.rotation.x=pi/2;
  const head=moving(ball(q,membrane,0,0,.397,.861,.861,.016));
  ball(q,membrane,0,0,-.397,.861,.861,.016);
  for(const z of [-.39,.39]){
    ring(q,bentwood,0,0,z,.896,.062);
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
  rod(p,silver,[-.87,.057,-.28],[.87,.057,-.28],.036);
  rod(q,brass,[0,-.894,.412],[0,-.894,.829],.036);
  const mallet=moving(group(q,0,-.89,.829));
  rod(mallet,oak,[0,0,0],[0,.906,0],.044);
  ball(mallet,felt,0,.906,0,.14);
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
  const d=rig.desk('Timpani',[7,1.5,2.2],5.3,-.3,.56,'timpani timp_roll');
  const set=group(rig.root,6.737,0,2.428);set.rotation.y=-.695;set.name='Timpani set';
  // Heads of 53 to 66 cm, on the scale of the piano keys.
  const grow=1.17;
  const drums=[-1,0,1].map(i=>{
    const g=group(set,i*1.52,0,-i*i*.8);g.rotation.y=[.36,-.1,-.38][i+1];g.scale.setScalar(grow);
    rig.shells.push({node:g,height:1.02,radius:(.64-.07*i)*grow});
    return kettle(g,.64-.07*i,dark);
  });
  const tenor=rig.desk('Drums',[7.75,2.75,-3.89],4.5,.2,.56,'bd_p bd_f drum_p drum_f drum_hi');
  const toms=[0,1,2].map(i=>{
    const g=group(rig.root,[6.46,8.15,9.39][i],1.44,-3.98);
    if(i===0)return concertDrum(g);
    return kettle(g,.69-.077*i,walnut);
  });
  const metal=rig.desk('Cymbals & gong',[-8.32,3.34,-3.54],4.77,.51,.27,'cym_roll crash gong');
  const c=group(rig.root,-8.32,1.44,-3.94);
  // A low stand in front of the gong carries only the beater.
  stand(group(c,.019,0,.61),1.22,.36);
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
  rod(c,brass,[-1.22,.23,-.112],[1.22,.23,-.112],.036);
  stand(group(c,1.25,0,.93),2.16,.34);
  // A threaded post, two felt washers and a wing nut hold the plate loosely.
  drum(c,silver,1.25,2.27,.93,.013,.3);
  drum(c,felt,1.25,2.236,.93,.06,.05);
  const nut=group(c,1.25,2.405,.93);
  drum(nut,brass,0,0,0,.021,.04);
  for(const s of [-1,1])ball(nut,brass,s*.034,.012,0,.021,.016,.006);
  const cym=moving(group(c,1.25,2.16,.93));
  lathe(cym,hammered,0,0,0,[[.02,.15],[.1,.134],[.18,.075],[.38,.041],[.695,0],[.695,-.012]]);
  drum(cym,felt,0,.168,0,.056,.038);
  const beaters=[-1,1].map(side=>{
    const x=1.25+side*.49;
    rod(c,brass,[1.25,1.65,.93],[x,1.726,1.734],.027);
    rod(c,brass,[x,1.726,1.734],[x,2.35,1.734],.027);
    ball(c,brass,x,2.35,1.734,.052);
    const arm=moving(group(c,x,2.35,1.734));
    rod(arm,oak,[0,0,0],[0,0,-.736],.021);
    ball(arm,felt,0,0,-.736,.083);
    return arm;
  });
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
