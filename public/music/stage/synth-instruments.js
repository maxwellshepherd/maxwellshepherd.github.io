import {keytops} from './keytops.js';
import {surface,luminous,silver,black,dark} from './materials.js';
import {pi,tau,clamp,vec,wire,part,group,moving,box,drum,ball,ring,hoop,rod,lathe,bend,glow} from './rig.js';
import {hit,hold,energy,strike,smooth,loudest,filterLift} from './motion.js';

const mint=0x50ffcd,orange=0xff9353,blue=0x479dff,pink=0xff449d,ice=0xadeeff,purple=0xa074ff;
const shell=surface(0x28263c,.77,.69),edge=surface(0x89acc6,.84,.77);
// Moulded plastic, dark enough that the lights around it show in its gloss.
const enamel=surface(0xa19e98,.0,.965),belt=surface(0x21131c,.31,.5);
const blackNote=n=>[1,3,6,8,10].includes(n%12);

// A bank of independent moving parts with one slot per sounding pitch.
// A ringing note can share its slot with the preparation for a repeated hit.
function pitched(rig,desk,low,actions){
  const frames=actions.map(()=>({}));
  rig.animate.push(t=>{
    for(const a of frames)a.level=a.attack=a.touch=a.age=0;
    for(const n of desk.notes){
      const a=frames[n.pitch-low];
      if(!a)continue;
      a.level=Math.max(a.level,energy(n,t)*smooth((t-n.t)/.033));
      const attack=hit(n,t,6)*n.dyn;
      if(attack>a.attack){a.attack=attack;a.age=t-n.t;}
      a.touch=Math.max(a.touch,strike(n,t));
    }
    actions.forEach((action,i)=>action(frames[i],t));
  });
}
function stand(g,h,w,color){
  const floor=-g.position.y;
  for(const x of [-w*.414,w*.414]){
    drum(g,shell,x,(h+floor)/2,0,.067,h-floor);
    for(const y of [floor+.12,h-.116])drum(g,edge,x,y,0,.084,.067);
    drum(g,dark,x,floor+.07,0,.183,.139,.126);
    // A long foot stops the instrument tipping forwards or back.
    box(g,shell,x,floor+.041,0,.13,.079,.86);
    for(const z of [-.38,.38])box(g,edge,x,floor+.083,z,.09,.012,.06);
  }
  box(g,shell,0,h,0,w,.167,.633);
  box(g,luminous(color,.53),0,h,.323,w-.12,.021,.018);
}
function face(g,m,x,y,z,r,h){
  return rod(g,m,[x,y,z-h/2],[x,y,z+h/2],r);
}

// Two tape loops wind backwards at the cadence. Each head tracks the
// pitch of one voice in the reverse dyad.
function tape(rig){
  const desk=rig.desk('Reverse tape',[-4.26,3.62,-2.35],3.77,.42,.19,'reverse');
  const g=group(rig.root,-4.26,.22,-2.56);g.rotation.y=.34;
  stand(g,2.46,2.58,orange);
  box(g,shell,0,3.395,0,2.59,1.74,.407);
  box(g,dark,0,3.398,.215,2.437,1.623,.056);
  const reels=[];
  for(const side of [-1,1]){
    const x=side*.613;
    const reel=moving(group(g,x,3.596,.33));
    face(reel,belt,0,0,0,.479,.151);
    ring(reel,edge,0,0,.1,.531,.032);
    ring(reel,luminous(orange,.79),0,0,.125,.506,.012);
    face(reel,edge,0,0,.144,.155,.084);
    face(reel,black,0,0,.189,.096,.039);
    for(let i=0;i<6;i++){
      const spoke=group(reel);spoke.rotation.z=i*pi/3;
      box(spoke,shell,0,.32,.095,.119,.41,.035);
      box(spoke,edge,0,.322,.119,.052,.384,.022);
      ball(spoke,black,0,.455,.14,.017);
    }
    ring(reel,luminous(orange,.8),0,0,.211,.086,.014);
    const head=moving(group(g,0,2.845,.354));
    box(head,edge,0,0,0,.188,.188,.182);
    const light=box(head,luminous(orange),0,0,.104,.144,.073,.027);
    const wheel=moving(group(g,side*.968,2.852,.356));
    face(wheel,edge,0,0,0,.091,.193);
    box(wheel,black,0,0,.103,.024,.126,.016);
    rod(g,belt,[side*1.083,3.518,.324],[side*1.046,2.832,.324],.022);
    reels.push({reel,head,wheel,light,side});
  }
  for(const y of [2.765,2.914])rod(g,y<2.8?belt:edge,[-.981,y,.34],[.981,y,.34],.018);
  rig.animate.push((t,e,still)=>{
    const notes=desk.notes.filter(n=>hold(n,t,.26)).sort((a,b)=>a.pitch-b.pitch);
    for(const [i,{reel,head,wheel,light,side}] of reels.entries()){
      const n=notes[i],v=n?energy(n,t):0;
      const travel=n?clamp((t-n.t)/n.dur):0;
      reel.rotation.z=side*.19+(still?0:tau*3*travel*travel);
      wheel.rotation.z=5*reel.rotation.z;
      const reach=n?smooth((t-n.t)/.16)*hold(n,t,.26):0;
      head.position.x=side*(.5+.575*reach*(n?clamp((n.pitch-64)/29)-.6:0));
      head.position.y=2.847-.048*v;light.light=.24+1.54*v;
    }
  });
}

// Three separately articulated mouths play the different vocal forms.
function vocoder(rig){
  const d=rig.desk('Vocoder',[4.22,3.52,-2.19],3.86,-.28,.16,'chop');
  const g=group(rig.root,4.26,.16,-2.56);g.rotation.y=-.34;
  stand(g,2.46,2.57,pink);
  const horns=[];
  for(let i=0;i<3;i++){
    const x=(i-1)*.806,y=i===1?3.77:3.15;
    bend(g,edge,[[x*.67,2.47,0],[x,y-.245,-.109],[x,y,-.066],[x,y,.24]],.117,32);
    const bell=group(g,x,y,.135);
    bell.rotation.y=(i-1)*.199;
    bell.rotation.x=-.145;
    const size=i===1?1.13:.91;
    bell.scale.setScalar(size);
    const flare=lathe(bell,edge,0,0,0,[[.126,0],[.134,.144],[.163,.234],[.224,.307],
      [.327,.382],[.479,.438],[.475,.462],[.318,.405],[.212,.339],[.132,.26],[.11,.18]]);
    flare.rotation.x=pi/2;
    ring(bell,shell,0,0,.451,.481,.024);
    const lip=moving(ring(bell,luminous(pink),0,0,.458,.442,.017));
    const throat=moving(group(bell,0,0,.396));
    face(throat,black,0,0,0,.267,.037);
    const core=ball(throat,luminous(orange,.41),0,0,.032,.211,.21,.047);
    for(let j=-2;j<=2;j++)box(throat,dark,0,j*.078,.083,.412-.032*j*j,.023,.028);
    const halo=moving(glow(bell,pink,0,0,.54,1.36,0));
    horns.push({throat,lip,core,halo});
  }
  rig.animate.push(t=>{
    horns.forEach(({throat,lip,core,halo},i)=>{
      let level=0,bend=0;
      for(const n of d.notes)if((n.form??n.pitch%3)===i){
        const v=energy(n,t)*smooth((t-n.t)/.037);
        if(v>level){level=v;bend=(n.pitch-66)/19;}
      }
      throat.scale.y=.27+level*.83;
      throat.position.z=.386+level*.065;
      throat.rotation.z=level*bend*.51;
      lip.light=.43+level;core.light=.09+1.41*level;halo.light=.55*level;
    });
  });
}

function harp(rig){
  const d=rig.desk('Harmony harp',[-4.91,2.159,-.49],4.08,.08,.36,'harmony');
  const g=group(rig.root,-4.91,.486,-.49);g.rotation.y=.32;
  stand(g,.74,2.62,mint);
  const top=u=>2.74-.827*u+.177*Math.sin(tau*u);
  const rail=Array.from({length:36},(_,i)=>[(i/35-.5)*2.39,top(i/35),0]);
  bend(g,shell,rail,.093,61);
  bend(g,luminous(mint,.68),rail.map(([x,y])=>[x,y,.091]),.013,61);
  for(const x of [-1.194,1.194]){
    const y=top(x<0?0:1);
    rod(g,edge,[x,.773,0],[x,y,0],.068);
    ball(g,shell,x,y,0,.103);
  }
  const voices=[];
  for(let p=52;p<=82;p++){
    const u=(p-52)/30,x=(u-.5)*2.24,y=top(.5+x/2.39);
    const cord=wire(g,silver,vec(x,.823,0),vec(x,y,0),blackNote(p)?.006:.009);
    ball(g,edge,x,y,.082,.021);
    const arm=moving(group(g,x,.872,.114));
    drum(g,shell,x,.815,.114,.026,.135);
    const h=(y-.823)*.26-.049;
    rod(arm,edge,[0,0,0],[0,h,-.096],.009);
    const tip=ball(arm,luminous(mint,.27),0,h,-.096,.021);
    voices.push(({level,attack,touch,age})=>{
      const draw=age>0?0:Math.max(0,touch-attack);
      arm.rotation.z=(-.027*draw+.026*attack)/h;
      tip.light=.34+level;
      cord.light=-.73*level;
      cord.wave.set(1,attack?.027*attack:.027*draw,attack?age*(55+p*.3):-1,.26);
    });
  }
  pitched(rig,d,52,voices);
}

function accordion(rig){
  const d=rig.desk('Octave bellows',[4.91,2.036,-.49],3.66,-.08,.37,'double');
  const g=group(rig.root,4.91,.486,-.49);g.rotation.y=-.32;
  stand(g,.802,2.536,orange);
  const ribs=[];
  for(let i=-9;i<=9;i++){
    const q=moving(group(g,0,1.516,0));
    box(q,shell,0,0,0,.063,.986,.487);
    box(q,luminous(i%3===0?orange:pink,.47),0,0,.255,.022,.827,.026);
    box(q,edge,0,.499,0,.031,.022,.478);
    ribs.push(q);
  }
  const ends=[];
  for(const sign of [-1,1]){
    const q=moving(group(g,0,1.52,0));
    box(q,edge,0,0,0,.425,1.243,.61);
    box(q,dark,0,0,.318,.368,1.184,.042);
    for(let j=0;j<7;j++)box(q,shell,0,.344+j*.034,.362,.287,.019,.033);
    ends.push(q);
  }
  const buttons=[];
  for(let p=48;p<=71;p++){
    const i=(p-48)%12;
    const btn=moving(group(ends[p<60?0:1],(i%3-1)*.109,.22-Math.floor(i/3)*.201,.376));
    const cap=face(btn,blackNote(p)?shell:enamel,0,0,0,.049,.087);
    buttons.push(({level})=>{btn.position.z=.38-.038*level;cap.light=-level;});
  }
  pitched(rig,d,48,buttons);
  rig.animate.push(t=>{
    let v=0;
    for(const n of d.notes)v=Math.max(v,energy(n,t)*smooth((t-n.t)/.112));
    const span=.764+.297*v;
    ribs.forEach((q,i)=>{q.position.x=span*(i-9)/9;q.scale.x=span/.61;});
    ends.forEach((q,i)=>q.position.x=(i?1:-1)*(span+.226));
  });
}

// Suspended above the tape deck and vocoder. Each metallic voice
// carries its own striker, fed by the actual note's attack.
function bells(rig,descant){
  const x=descant?4.32:-4.32,hex=descant?ice:orange;
  const d=rig.desk(descant?'Descant chimes':'Spark bells',[x,5.472,-3.36],3.84,descant?-.24:.24,.131,
    descant?'descant':'spark');
  const g=group(rig.root,x,0,-3.39);g.rotation.y=descant?-.31:.31;
  for(const s of [-1,1]){
    rod(g,edge,[s*1.38,0,0],[s*1.38,6.29,0],.046);
    // Stay the frame against the lighting truss behind it.
    const outside=s===Math.sign(x),high=outside?6.51:7.38;
    const truss=vec(Math.sign(x)*Math.sqrt(8.7**2-high**2),high,-8.1).sub(g.position)
      .applyAxisAngle(vec(0,1,0),-g.rotation.y);
    rod(g,shell,[s*1.38,6.28,0],truss.toArray(),.043);
    rod(g,edge,[s*1.38,6.29,0],[s*1.38,6.29,.24],.024);
  }
  rod(g,edge,[-1.41,6.29,.24],[1.41,6.29,.24],.024);
  for(const y of [6.243,6.36])rod(g,edge,[-1.427,y,0],[1.427,y,0],.039);
  rod(g,luminous(hex,.51),[-1.39,6.302,0],[1.39,6.302,0],.016);
  const voices=[];
  for(let pitch=69;pitch<=90;pitch++){
    const u=(pitch-69)/21,cx=(u-.5)*2.543,base=4.612+u*.72;
    const key=moving(group(g,cx,6.23,0)),h=6.23-base;
    drum(key,edge,0,-.154,0,.007,.312);
    if(descant){
      drum(key,silver,0,-h/2-.132,0,.044,h-.263);
      for(const dy of [0,.041,.124])hoop(key,shell,0,-h+dy,0,.046,.006);
    }else{
      drum(key,shell,0,-h*.5,0,.018,h-.16);
      const bell=lathe(key,edge,0,-h,0,[[.048,0],[.05,.021],[.031,.135],
        [.031,.18],[.013,.205],[.006,.207]]);
      bell.scale.z=2.04;
    }
    const cap=drum(key,luminous(hex,.4),0,-h+.068,0,.047,.044);
    const mallet=moving(group(g,cx,base+.217,.24));
    rod(g,shell,[cx,6.29,.24],[cx,base+.217,.24],.009);
    const reach=descant?-.163:-.128;
    rod(mallet,edge,[0,0,0],[0,-.17,reach],.008);
    ball(mallet,enamel,0,-.17,reach,.03);
    voices.push(({level,touch,attack,age})=>{
      mallet.rotation.x=-.66+.66*touch;
      key.rotation.x=attack*(.079*Math.sin(age*28)+.041);
      cap.light=.32+level*1.45;
    });
  }
  pitched(rig,d,69,voices);
}

function halo(rig){
  const d=rig.desk('Glass halo',[0,6.789,-5.77],6.62,-.13,.22,'halo');
  const g=group(rig.root,0,6.768,-5.82);
  const rim=Array.from({length:33},(_,i)=>[(i-16)*.164,.364-.304*((i-16)/16)**2,.51*Math.cos(i*pi/16)]);
  bend(g,edge,rim,.053,66);
  for(const i of [4,28]){
    const x=rim[i][0];rod(g,edge,rim[i],[x,1.77,-2.28],.043);
  }
  const voices=[];
  for(let p=69;p<=90;p++){
    const i=p-69,x=(i-10.5)*.234,y=.364-.304*(x/2.624)**2,z=.51*Math.cos((x/2.624+1)*pi);
    const stem=group(g,x,y,z);
    const cup=moving(group(stem));
    drum(cup,edge,0,-.163,0,.011,.344);
    ball(cup,shell,0,-.365,0,.099,.147,.099);
    const rim=hoop(cup,luminous(purple,.57),0,-.422,0,.102,.014);
    const aura=glow(cup,ice,0,-.429,.062,.885,.074);
    voices.push(({level},t)=>{
      cup.position.y=-.245*level;cup.rotation.x=.099*level*Math.sin(17*t+i);
      rim.light=.52+level*1.8;aura.light=.045+level*.98;
    });
  }
  pitched(rig,d,69,voices);
}

// Compact analogue bass synth with a playable keyboard, patch leads,
// a row of faders and an envelope meter.
function keyboard(rig){
  const d=rig.desk('Bass synth',[-2.79,1.54,.852],3.5,.424,.64,'bass');
  const p=group(rig.root,-2.79,0,.733);p.rotation.y=.312;p.name=d.name;
  stand(p,1.07,2.368,blue);
  box(p,shell,0,1.2,-.24,2.2,.2,.1);
  const panel=group(p,0,1.33,0);panel.rotation.x=.243;
  box(panel,shell,0,0,0,2.356,.182,1.126);
  box(panel,shell,0,.195,-.5,2.28,.21,.1);
  const rack=group(panel,0,.308,-.278);rack.rotation.x=.374;
  box(rack,surface(0x141524,.46,.52,10),0,0,0,2.361,.267,.601);
  const {raised,profile}=keytops(true);
  for(const x of [-1.141,1.141]){
    box(panel,shell,x,.106,.253,.081,.114,.613);
    for(const z of [-.25,.25]){
      drum(rack,black,x*.954,.136,z,.025,.013);
      drum(rack,edge,x*.954,.144,z,.02,.007);
      box(rack,black,x*.954,.148,z,.024,.002,.004).rotation.y=x+z;
    }
  }
  // Oiled wooden cheeks, screwed on from the side.
  const cheek=surface(0x5a3420,.04,.5,1);
  for(const x of [-1.161,1.161]){
    box(rack,cheek,x,.026,0,.066,.334,.648);
    for(const z of [-.22,.22])drum(rack,edge,x+Math.sign(x)*.034,.03,z,.017,.006).rotation.z=pi/2;
  }
  const keys=[],sliders=[];
  let left=-1.096;
  for(let pitch=24;pitch<=53;pitch++){
    const sharp=blackNote(pitch),x=left+(sharp?0:.061);
    const pivot=moving(group(panel,x,.16,.053));
    pivot.scale.set(2.055,1.65,1.191);
    // Cheap springs never hold a keyboard quite level.
    const odd=k=>Math.sin(pitch*k)*43758.5453%1;
    pivot.position.y+=.0062*odd(12.99);pivot.rotation.z=.017*odd(7.31);pivot.rotation.y=.0036*odd(3.77);
    let key;
    if(sharp){
      key=part(pivot,raised,black,.013,0,0);
      key.rotation.y=-pi/2;
    }else{
      const [base,top]=profile(blackNote(pitch-1),pitch<53&&blackNote(pitch+1));
      part(pivot,base,enamel,0,-.026,0).rotation.x=-pi/2;
      key=part(pivot,top,enamel,0,.017,0);
      key.rotation.x=-pi/2;
      box(pivot,enamel,0,-.005,.421,.054,.041,.005);
      left+=.122;
    }
    keys.push(({level,touch})=>{
      pivot.rotation.x=.058*Math.max(touch,smooth(level*3));key.light=-level*.63;
    });
  }
  for(let j=0;j<8;j++){
    const x=-.373+.124*j;
    box(rack,black,x,.14,0,.03,.015,.386);
    const slider=moving(group(rack,x,.171,0));
    box(slider,black,0,-.004,0,.086,.04,.074);
    box(slider,shell,0,.02,0,.078,.018,.05);
    box(slider,luminous(mint,.45),0,.028,0,.07,.006,.011);
    sliders.push(slider);
  }
  for(const s of [-1,1])for(let j=0;j<3;j++)for(let k=0;k<2;k++){
    const x=s*(.673+.169*j),z=k*.252-.12;
    drum(rack,edge,x,.171,z,.061,.077);
    const knob=group(rack,x,.215,z);
    knob.rotation.y=Math.sin(17*x+6*z)*1.81;
    drum(knob,black,0,0,0,.054,.054);
    for(let i=0;i<18;i++){
      const a=i*tau/18;
      drum(knob,shell,.053*Math.sin(a),0,.053*Math.cos(a),.004,.049);
    }
    box(knob,luminous(s<0?mint:orange,.71),0,.03,-.03,.014,.008,.038);
  }
  for(let j=0;j<3;j++){
    const x=-1.017+j*.169;
    // The leads cross over, and hang down behind the panel by whatever
    // length each has to spare.
    const X=x+1.696+[.169,-.169,0][j],hue=luminous(j===1?orange:mint,.39);
    const lead=surface([0x16161a,0x6d1620,0x1d2a55][j],.02,.42);
    for(const [u,lean] of [[x,.07-.05*j],[X,-.04-.05*j]]){
      drum(rack,edge,u,.139,-.256,.031,.012);ring(rack,black,u,.146,-.256,.024,.005).rotation.x=pi/2;
      const plug=group(rack,u,.146,-.256);plug.rotation.set(-.1,0,-lean);
      drum(plug,edge,0,.012,0,.0135,.03);
      drum(plug,black,0,.058,0,.0235,.066);
      for(const y of [.036,.044,.052])hoop(plug,shell,0,y,0,.0235,.0022);
      hoop(plug,hue,0,.078,0,.0235,.0035);
      drum(plug,lead,0,.108,0,.0135,.036,.0205);
      for(const y of [.101,.11,.119])hoop(plug,black,0,y,0,.0165,.0022);
    }
    bend(rack,lead,[[x+.007,.26,-.268],[x+.012-.01*j,.33,-.295],
      [x+[.07,.02,.1][j],[.345,.37,.3][j],-.375],[x+[.3,.2,.36][j],[.13,.23,.02][j],-.45-.03*j],
      [x+.82,[-.08,.05,-.13][j],-.47-.035*j],[X-[.3,.42,.22][j],[.1,.16,.07][j],-.46-.02*j],
      [X-[.05,.09,.02][j],[.34,.32,.35][j],-.375],[X-.012,.325,-.295],[X-.006,.26,-.268]],.0125,64);
  }
  pitched(rig,d,24,keys);
  rig.animate.push((t,e,still,source)=>{
    const v=loudest(d.notes,t);
    const bins=still?null:source?.engine?.spectrum?.('bass');
    sliders.forEach((s,i)=>{
      const u=bins?Math.max(bins[2*i+1],bins[2*i+2])/255:v;
      // Each fader rests where the last player left it.
      const rest=.122-.1*(.5+.5*Math.sin(i*2.4+.7));
      s.position.z=rest-(rest+.127)*u*u;
    });
  });
}

// The bass double uses opposed rotating drums. Both shafts visibly
// counter-rotate, with a slight difference in their rotational speeds.
function reese(rig){
  const d=rig.desk('Reese rotors',[2.77,1.44,.78],3.32,-.34,.276,'reese');
  const g=group(rig.root,2.78,0,.692);g.rotation.y=-.32;g.name=d.name;
  stand(g,.841,2.274,mint);
  const drums=[];
  for(const side of [-1,1]){
    const y=1.507+side*.302;
    rod(g,edge,[-1.16,y,0],[1.16,y,0],.077);
    const rotor=moving(group(g,0,y,0)),teeth=[];
    for(let i=0;i<18;i++){
      const slice=group(rotor,(i-8.5)*.105,0,0);
      slice.rotation.x=i*.406;
      rod(slice,shell,[-.051,0,0],[.051,0,0],.216);
      ring(slice,edge,0,0,0,.222,.019).rotation.y=pi/2;
      for(const dir of [-1,1])teeth.push(box(slice,luminous(side>0?mint:blue,.84),0,.228*dir,0,.094,.031,.108));
    }
    drums.push({rotor,teeth});
    box(g,shell,1.017*side,1.457,0,.171,1.273,.64);
    box(g,luminous(mint,.42),1.017*side,1.456,.326,.047,1.105,.024);
  }
  rig.animate.push((t,e,still)=>{
    for(const [i,{rotor,teeth}] of drums.entries()){
      let phase=0,power=0;
      for(const n of d.notes){
        // Each slice has two identical teeth. Quantize to half turns
        // so it can leave the queue without changing the visible pose.
        const turns=Math.max(1,Math.round(n.dur*(3+i+(n.pitch-28)*.118)));
        phase+=pi*turns*smooth((t-n.t)/Math.max(.259,n.dur));
        power=Math.max(power,energy(n,t)*(.41+.86*filterLift(n,t)));
      }
      rotor.rotation.x=still?0:(i?1:-1)*phase;
      for(const tooth of teeth)tooth.light=.16+power*1.8;
    }
  });
}

export function synthInstruments(rig){
  tape(rig);vocoder(rig);harp(rig);accordion(rig);
  bells(rig,true);bells(rig,false);halo(rig);keyboard(rig);reese(rig);
}
