import {oscilloscope} from './scope.js';
import {skyline} from './skyline.js';
import {synthInstruments} from './synth-instruments.js';
import {surface,luminous,silver,black,dark} from './materials.js';
import {pi,tau,clamp,vec,wire,between,group,moving,box,drum,ball,ring,hoop,rod,lathe,bend,glow,shade,beam,cable} from './rig.js';
import {hit,hold,energy,strike,smooth,filterLift} from './motion.js';

const cyan=0x42edff,ice=0xb8ffff,blue=0x4f7aff,violet=0x9455ff,pink=0xff359c;
const steel=surface(0x3d3e47,.85,.84),graphite=surface(0x1c1c24,.58,.52,3);
const pearl=surface(0x98a3b2,.83,.9),rubber=surface(0x080715,.09,.42,3);

function dais(rig,p,r,height,hex){
  rig.tubes.push({node:p,y:height*.71,radius:r,hex});
  shade(p,0,0,0,r*2.84,r*2.84);
  drum(p,steel,0,height*.5,0,r,height,r*.973);
  hoop(p,luminous(hex,.78),0,height*.71,0,r,.034);
  // A bent tube has two ends. They meet at the back of a black boot, with
  // the lead running down, and clear clips hold the rest to the base.
  const seam=.9+2.4*Math.sin(p.position.x*7.1+p.position.z*3.3),at=(a,l)=>[l*Math.sin(a),height*.71,l*Math.cos(a)];
  for(const s of [-1,1])rod(p,rubber,at(seam+s*.026/r,r),at(seam+s*.115/r,r),.046);
  rod(p,rubber,at(seam,r+.012),[r*1.01*Math.sin(seam),.02,r*1.01*Math.cos(seam)],.012);
  for(let i=1;i<6;i++){
    const a=seam+i*tau/6;
    rod(p,pearl,at(a-.011/r,r+.006),at(a+.011/r,r+.006),.043);
  }
  drum(p,graphite,0,height,0,r,.058);
  hoop(p,pearl,0,height+.03,0,r*.95,.029);
  for(let i=0;i<12;i++){
    const a=i*pi/6;
    const lug=group(p,r*.934*Math.cos(a),height*.365,r*.934*Math.sin(a));
    lug.rotation.y=pi*.5-a;
    box(lug,rubber,0,0,r*.046,r*.111,height*.325,.029);
    box(lug,pearl,0,0,r*.061,r*.069,height*.33,.014);
    ball(lug,steel,0,0,r*.069,.021);
  }
}
// A tower of box truss on a ballasted base. Two lamps are clamped to it, and
// their leads run down one leg. A row of light tubes is clamped to the front,
// each with metal caps and a short lead on to the next.
const alloy=surface(0x9aa1b0,.86,.6),housing=surface(0x121219,.2,.5,3);
function truss(p,h,hex,level,seed){
  const a=.33,step=.74,count=Math.floor((h-.5)/step),top=.3+count*step;
  const corners=[[-a,-a],[a,-a],[a,a],[-a,a]];
  box(p,housing,0,.05,0,1.42,.1,1.42);
  for(const [x,z] of corners){
    box(p,housing,1.55*x,.2,1.55*z,.34,.2,.34);
    rod(p,alloy,[x,.1,z],[x,top+.08,z],.044);
    drum(p,alloy,x,.13,z,.085,.07);
  }
  for(let f=0;f<4;f++){
    const [x,z]=corners[f],[u,w]=corners[(f+1)%4];
    for(let k=0;k<count;k++){
      const y=.3+k*step,flip=(k+f)%2;
      rod(p,alloy,[flip?x:u,y,flip?z:w],[flip?u:x,y+step,flip?w:z],.019);
      if(k%3===0)rod(p,alloy,[x,y,z],[u,y,w],.024);
    }
    rod(p,alloy,[x,top,z],[u,top,w],.03);
  }
  // Sections are pinned together, which leaves a pair of collars at a joint.
  for(let k=3;k<count;k+=3)for(const [x,z] of corners)drum(p,steel,x,.3+k*step,z,.06,.13);
  box(p,housing,0,top+.12,0,.86,.09,.86);
  const pieces=Math.max(1,Math.round((top-.6)/1.62)),span=(top-.6)/pieces;
  for(let k=0;k<pieces;k++){
    const y=.42+(k+.5)*span,half=span/2-.075,z=a+.1,worn=Math.sin(k*5.3+seed*3.1);
    // Gas glows evenly along the glass but fades before the electrodes, and
    // no two tubes have run for the same number of hours.
    const run=level*(1+.22*worn);
    drum(p,luminous(hex,run),0,y,z,.031,2*half-.2);
    for(const s of [-1,1]){
      drum(p,luminous(hex,run*.38),0,y+s*(half-.07),z,.0305,.062);
      drum(p,luminous(hex,run*.1),0,y+s*(half-.02),z,.0305,.04);
      drum(p,pearl,0,y+s*(half+.022),z,.039,.05);
      drum(p,rubber,0,y+s*(half+.052),z,.028,.024);
      // Clamp on a cross bar.
      const h=y+s*half*.56;
      rod(p,alloy,[-a,h,a],[a,h,a],.017);
      drum(p,rubber,0,h,z,.043,.055);
      box(p,steel,0,h,a+.045,.05,.05,.09);
    }
    if(k)bend(group(p,0,y-span/2,z),rubber,[[0,.05,0],[.05,.045,.015],[.085,0,.025],[.05,-.045,.015],[0,-.05,0]],.009);
  }
  const lead=surface(0x07070c,.03,.4);
  const wander=Array.from({length:9},(_,k)=>[-a-.052+.012*Math.sin(k*2.3+seed),.1+k*(top-.5)/8,-a+.028*Math.sin(k*1.7+seed*2)]);
  bend(p,lead,wander,.021,40);
  for(const [k,u] of [[0,.56],[1,.84]]){
    const side=(k+seed)%2?1:-1,y=top*(u+.04*Math.sin(seed*2.1));
    rod(p,alloy,[-a,y,a],[a,y,a],.026);
    // Yoke, body, cooling fins and a dark lens, hung from a hook clamp.
    const lamp=group(p,side*.2,y-.06,a+.05);
    drum(lamp,housing,0,.055,-.02,.055,.09).rotation.x=pi/2;
    rod(lamp,housing,[0,.02,0],[0,-.12,.1],.024);
    box(lamp,housing,0,-.13,.12,.42,.035,.09);
    for(const q of [-1,1])box(lamp,housing,q*.205,-.29,.12,.025,.33,.08);
    const head=group(lamp,0,-.38,.12);head.rotation.set(.5+.25*Math.sin(seed+k*2),-side*.35+.3*Math.sin(seed*1.9+k),0,'YXZ');
    const can=drum(head,housing,0,0,.02,.15,.38,.17);can.rotation.x=pi/2;
    for(let j=0;j<5;j++)ring(head,rubber,0,0,-.15+.045*j,.152,.009);
    ring(head,steel,0,0,.21,.165,.016);
    // A few are working. The rest wait for their cue.
    const on=(seed*2+k)%5===1;
    ball(head,on?luminous(0xffe0b4,.9):surface(0x20233a,.3,.95),0,0,.2,.15,.15,.035);
    if(on)glow(head,0xffcf9a,0,0,.26,1.5,.4);
  }
}
function city(rig){
  const p=rig.root;
  drum(p,surface(0x090d1a,.79,.91,7),0,-.332,0,11.75,.62);
  for(let j=0;j<5;j++)hoop(p,j%2?steel:luminous(blue,j===2?.42:.2),0,0,0,6.72+j*1.19,.019);
  // The deck rings are bent in sections. Clips hold them down, and a black
  // coupling hides the electrodes where two sections meet.
  for(const r of [6.72,9.1,11.48])for(let j=0;j<24;j++){
    const a=(j+.5)*pi/12+r,joint=j%4===0;
    const clip=group(p,r*Math.sin(a),0,r*Math.cos(a));clip.rotation.y=a;
    box(clip,joint?rubber:steel,0,.008,0,joint?.21:.034,.046,joint?.062:.07);
  }
  for(let i=-30;i<30;i++){
    const a=i*pi/30;
    // Flat rubber joints between the deck plates.
    box(p,rubber,6.7*Math.sin(a),-.023,6.7*Math.cos(a),.017,.008,10.16).rotation.y=a;
  }
  // Power and signal runs, taped to the deck where they cross a path.
  const lead=surface(0x07070c,.03,.4),tape=surface(0x15151d,.01,.15);
  for(const run of [
    [[-2.5,.5],[-3.3,1.7],[-5.2,2.3],[-7.4,.7],[-8.8,-.9]],[[-2.9,.35],[-2.35,-.8],[-1.86,-1.62]],
    [[-6.2,3.5],[-5.1,2.9],[-3.9,3.4],[-3.1,4.6]],[[2.9,.3],[3.6,1.7],[5.4,1.9],[7.7,.4],[8.9,-1]],
    [[6.4,3.6],[5.2,2.9],[4,3.2],[3.3,4.5]]
  ])cable(p,lead,tape,run,.017,2);
  // A steel railing with taut wires guards the edge of the roof, and the
  // cases the show travels in are parked beside the stage.
  const post=i=>{const a=pi+i*.118;return [11.55*Math.sin(a),11.55*Math.cos(a)];};
  for(let i=-13;i<=13;i++){
    const [x,z]=post(i);
    rod(p,steel,[x,-.02,z],[x,1.12*2.4,z],.032);
    drum(p,steel,x,0,z,.1,.03);
    if(i<13){
      const [u,w]=post(i+1);
      rod(p,steel,[x,2.69,z],[u,2.69,w],.038);
      for(const y of [.55,1.08,1.61,2.14])rod(p,pearl,[x,y,z],[u,y,w],.0065);
    }
  }
  const skin=surface(0x1f2027,.03,.47,3),edge=surface(0xb2b5bb,.9,.66),dish=surface(0x85888f,.88,.7);
  const gaffer=[0xb8b2a2,0xa8862a,0x9c3b34,0x3b6f8f];
  for(const [x,z,turn,w,h,d,lift] of [[-10.15,2.5,.42,1.9,1.35,1.2,0],[-10.05,2.55,.55,1.25,.75,.95,1.62],[10.25,3.1,-.5,1.5,1.7,1.2,0],[9.9,.95,-.16,1.7,1.1,1.1,0]]){
    const g=group(p,x,lift,z);g.rotation.y=turn;g.name='Flight case';
    const base=lift?0:.24;
    if(!lift)for(const s of [-1,1])for(const e of [-1,1]){
      const wheel=drum(g,rubber,s*w*.38,.11,e*d*.36,.11,.07);wheel.rotation.z=pi/2;
      box(g,edge,s*w*.38,.21,e*d*.36,.14,.05,.18);
    }
    box(g,skin,0,base+h/2,0,w,h,d);
    for(const s of [-1,1])for(const e of [-1,1]){
      box(g,edge,s*w/2,base+h/2,e*d/2,.05,h,.05);
      box(g,edge,0,base+h/2+s*h/2,e*d/2,w,.05,.05);box(g,edge,s*w/2,base+h/2+e*h/2,0,.05,.05,d);
      for(const t of [-1,1])ball(g,edge,s*w/2,base+h/2+e*h/2,t*d/2,.052);
    }
    for(const y of [.68,.72])box(g,edge,0,base+h*y,0,w+.012,.02,d+.012);
    // Butterfly latches turn in a pressed dish across the joint of the lid.
    // Spring handles sit in deeper dishes below them.
    for(const s of [-.28,.28]){
      const latch=group(g,s*w,base+h*.7,d/2);
      box(latch,edge,0,0,.006,.19,.2,.01);box(latch,rubber,0,0,.0085,.15,.16,.01);box(latch,dish,0,0,.011,.13,.14,.009);
      drum(latch,edge,0,0,.018,.034,.014).rotation.x=pi/2;
      const wing=group(latch,0,0,.03);wing.rotation.z=.5*Math.sin(x*7+s*9);
      for(const t of [-1,1])ball(wing,edge,t*.027,0,0,.026,.016,.006);
      for(const t of [-1,1])for(const u of [-1,1])ball(latch,dish,t*.084,u*.089,.012,.007);
    }
    for(const s of h>1?[-.26,.26]:[0]){
      const grip=group(g,s*w,base+h*.36,d/2);
      box(grip,edge,0,0,.006,.3,.23,.01);box(grip,rubber,0,.004,.0085,.25,.17,.01);
      for(const t of [-1,1])box(grip,dish,t*.098,.03,.022,.02,.034,.028);
      rod(grip,rubber,[-.09,-.036,.031],[.09,-.036,.031],.018);
      for(const t of [-1,1]){rod(grip,dish,[t*.098,.03,.026],[t*.098,-.036,.031],.008);for(const u of [-1,1])ball(grip,dish,t*.138,u*.101,.012,.008);}
    }
    // Strips of cloth tape, written on and torn off again show after show.
    for(let k=0;k<3;k++){
      const strip=group(g,w*(-.3+.29*k+.05*Math.sin(x*3+k)),base+h*(k===1?.53:.13+.03*k),d/2+.004);
      strip.rotation.z=.06*Math.sin(x*5+k*3);
      box(strip,surface(gaffer[(k+Math.round(Math.abs(x*2)))%4],.0,.16),0,0,0,.21+.07*Math.sin(z*4+k),.055,.002);
    }
  }
  skyline(rig);
  // A suspended truss, with view through to the skyline.
  for(const r of [8.37,8.59,9.03,9.28]){
    ring(p,r===8.59?luminous(violet,.38):steel,0,.02,-8.1,r,r===8.59?.036:.109);
  }
  for(let i=-25;i<=25;i++){
    const a=i*.061;
    const b=group(p,8.86*Math.sin(a),.02+8.86*Math.cos(a),-8.1);
    b.rotation.z=-a;
    box(b,pearl,0,0,0,.118,.79,.33);
    // Only every fourth rung is a working light. The rest idle, and two
    // have failed.
    box(b,i===-9||i===14?rubber:luminous(i%4?blue:cyan,i%4?.24:.9),0,0,.17,.055,.55,.032);
  }
  for(const s of [-1,1]){
    for(let i=0;i<=3;i++){
      const g=group(p,s*(9.8+i*1.07),0,-5.54+i*3.4);
      const h=9.44-i*.83;
      g.rotation.y=-s*(.12+.13*i);
      truss(g,h*.91,i%2?cyan:pink,[.75,.5,.38,.3][i],i+(s>0?4:0));
      glow(g,i%2?cyan:violet,0,h*.48,.59,7,.34);
    }
    // Haze hangs between the deck and the city. Any closer, and these flat
    // sprites would cut a straight line across the pillars.
    glow(p,s<0?blue:pink,s*8.2,5.4,-14.2,21,.62);
  }
}

function oscillator(rig){
  const d=rig.desk('Orbital lead',[0,4.03,-4.23],7.95,.23,.32,'lead');
  const scopeView=rig.detail(d,'Lead oscilloscope',[0,4.09,-3.904],2.64,-.09,.158);
  // Separate the lead's thin luminous rails from the distant windows.
  d.aperture=scopeView.aperture=9;
  const mount=group(rig.root,0,.54,-4.23);
  mount.scale.setScalar(.765);
  drum(mount.parent,steel,0,.26,-4.23,2.52,.55,2.44);
  dais(rig,mount,3.19,.57,violet);
  for(const s of [-1,1]){
    const brace=[[1.72*s,.53,0],[2.94*s,1.22,0],[3.59*s,3.39,0],[3.56*s,4.59,0]];
    bend(mount,steel,brace,.187);
    bend(mount,luminous(cyan),brace.map(([x,y])=>[x,y,.177]),.029);
    rod(mount,pearl,[3.037*s,4.59,0],[3.8*s,4.59,0],.224);
    ball(mount,steel,3.53*s,4.59,0,.358);
    for(const r of [.153,.236,.319])ring(mount,r===.236?luminous(blue):pearl,3.53*s,4.59,.22,r,.018);
    for(let j=0;j<9;j++){
      const a=j*tau/9;
      ball(mount,silver,3.53*s+.272*Math.cos(a),4.59+.272*Math.sin(a),.235,.031);
    }
    glow(mount,cyan,3.53*s,4.61,.29,1.53,.66);
  }
  // The three rings share a centre. Each bearing carries its child on
  // exactly one axis, including the last pair supporting the instrument.
  const heart=group(mount,0,4.59,0);
  const rings=[],bearing=surface(0xbe9058,.81,.79);
  function journal(parent,radius,axis,reach,hex){
    for(const s of [-1,1]){
      const g=group(parent);
      g.rotation.z=axis==='x'?-s*pi/2:s===1?0:pi;
      drum(g,pearl,0,radius+reach*.5,0,.067,reach);
      for(const end of [radius,radius+reach]){
        const h=end===radius?1:-1;
        drum(g,steel,0,end+h*.068,0,.142,.18);
        drum(g,bearing,0,end+h*.152,0,.117,.04);
        for(let j=0;j<3;j++)hoop(g,pearl,0,end+h*(.063+.031*j),0,.142,.009);
        hoop(g,luminous(hex,.84),0,end+h*.177,0,.091,.012);
      }
      drum(g,graphite,0,radius+reach*.5,0,.089,reach-.43);
      for(let j=-1;j<=1;j++)hoop(g,silver,0,radius+reach*.5+j*.031,0,.09,.009);
    }
  }
  let parent=heart;
  for(let j=0;j<3;j++){
    const r=2.98-j*.74,hex=[cyan,pink,blue][j];
    if(j)journal(parent,r,j===1?'y':'x',.74,hex);
    const carrier=moving(group(parent));
    carrier.name='Lead gimbal '+j;
    parent=carrier;
    ring(carrier,steel,0,0,0,r,.086);
    ring(carrier,pearl,0,0,-.062,r+.048,.018);
    ring(carrier,luminous(hex,.82),0,0,0,r+.079,.021);
    const hoopLight=ring(carrier,luminous(hex,.88),0,0,.084,r,.024);
    const arm=group(carrier);
    for(let k=0;k<48;k++){
      const a=k*tau/48;
      const holder=group(carrier,r*Math.sin(a),r*Math.cos(a),0);
      holder.rotation.z=-a;
      if(k%4){
        box(holder,k%2?pearl:luminous(hex,.7),0,.105,-.007,.023,k%2?.042:.078,.039);
      }else{
        box(holder,steel,0,0,0,.117,.255,.192);
        for(const sign of [-1,1])box(holder,pearl,sign*.047,0,.098,.015,.24,.023);
        ball(holder,bearing,0,0,.096,.044,.045,.025);
        ring(holder,pearl,0,0,.116,.037,.006);
        box(holder,black,0,0,.122,.043,.009,.005).rotation.z=a*3.3;
      }
    }
    // A travelling pickup runs on the polished front lip of each ring.
    ring(carrier,pearl,0,0,.138,r,.012);
    const trolley=group(arm,r,0,.183);
    box(trolley,steel,0,0,0,.223,.333,.079);
    for(const s of [-1,1]){
      for(const y of [-.108,.108])ball(trolley,bearing,s*.046,y,-.045,.034);
      box(trolley,pearl,s*.102,0,.025,.023,.317,.078);
    }
    ring(trolley,silver,0,0,.073,.089,.018);
    ball(trolley,luminous(hex,1.6),0,0,.084,.084,.084,.048);
    const halo=glow(trolley,hex,0,0,.142,1.32,.69);
    rings.push({carrier,arm,hoopLight,halo});
  }
  journal(parent,.87,'y',.63,blue);
  const housing=group(parent);
  housing.name='Lead suspension';
  const sphere=group(housing);
  sphere.name='Lead scope housing';
  // Spun housing with a turned bezel, recessed glass and a brass gasket.
  const shell=lathe(sphere,graphite,0,0,0,[[0,-.67],[.34,-.65],[.59,-.529],[.78,-.27],
    [.868,-.094],[.881,.028],[.871,.168],[.82,.301],[.741,.39],[.693,.398],[.667,.345],[0,.307]]);
  shell.rotation.x=pi/2;
  for(const [z,r,w,m] of [[-.32,.764,.025,pearl],[-.15,.865,.023,steel],[.16,.878,.018,pearl],
    [.311,.817,.023,bearing],[.352,.788,.011,pearl],[.381,.744,.018,pearl],[.397,.683,.016,bearing],
    [.401,.708,.009,luminous(cyan,.7)]])ring(sphere,m,0,0,z,r,w);
  const vanes=[];
  for(let j=0;j<32;j++){
    const a=(j+.5)*tau/32;
    const q=group(sphere);
    q.rotation.z=-a;
    box(q,steel,0,.838,.22,.093,.096,.102);
    const rib=box(q,pearl,0,0,.208,.049,.061,.059);
    const tip=box(q,luminous(cyan),0,0,.235,.038,.04,.04);
    ball(q,bearing,0,.749,.386,.018,.018,.012);
    vanes.push({rib,tip});
  }
  rig.scope=oscilloscope(rig,sphere);
  const field=glow(sphere,cyan,0,0,.511,1.92,.134);
  rig.animate.push((t,e,still,source)=>{
    let drive=0,voice;
    for(const n of d.notes){
      const level=energy(n,t)*smooth((t-n.t)/.024);
      if(level>drive){drive=level;voice=n;}
    }
    const spectrum=still?null:source?.engine?.spectrum?.('lead');
    const rate=source?.ctx?.sampleRate??48000;
    const sound=voice?.sound,colour=sound==='voice'?pink:sound==='mallet'?0xffb464:sound==='saw'?0x6cffa0:cyan;
    const fundamental=440*2**(((voice?.pitch??69)-69)/12);
    rig.scope.update(source?.engine,t,rate,fundamental,colour,still);
    vanes.forEach(({rib,tip},i)=>{
      const f=124*2**(i/5.16);
      let value=0;
      if(spectrum){
        const lo=Math.round(f*1024/rate),hi=Math.ceil(f*1.19*1024/rate);
        for(let k=lo;k<=hi;k++)value=Math.max(value,spectrum[k]/255);
        value=value*value;
      }else if(voice)value=drive*Math.exp(-3*Math.abs(Math.log2(f/fundamental)));
      const stroke=.21*value;
      rib.scale.y=.091+stroke;
      rib.position.y=.906+stroke*.5;
      tip.position.y=.958+stroke;
      tip.finish.hex=colour;
      tip.light=.14+1.15*value;
    });
    // Counter-rotate the inner two bearings to keep the face pointing
    // toward the seats. A final roll bearing levels the graticule.
    const time=still?0:e;
    const a=.44+.46*Math.sin(.58*time)+(still?0:.124*drive);
    const b=-.92*Math.cos(.473*time)+.15*Math.sin(.41*time);
    const tilt=a+.143;
    const c=-Math.atan2(Math.sin(tilt),Math.cos(tilt)*Math.cos(b));
    rings[0].carrier.rotation.x=a;
    rings[1].carrier.rotation.y=b;
    rings[2].carrier.rotation.x=c;
    housing.rotation.y=-Math.asin(Math.sin(b)*Math.cos(tilt));
    sphere.rotation.z=Math.asin(Math.sin(b)*Math.sin(c));
    field.finish.hex=colour;
    field.light=.074+drive*.23;
    rings.forEach(({arm,halo,hoopLight},i)=>{
      let phase=0,level=0;
      for(const n of d.notes){
        const u=clamp((t-n.t)/Math.max(n.dur,.38));
        const v=energy(n,t)*smooth((t-n.t)/.031);
        level=Math.max(level,v*((n.timbre??0)%3===i?1:.51));
        // Short accents deflect the carriage and let it rebound. A full
        // turn in a sixteenth note would strobe at lower frame rates.
        const pitch=((n.pitch+4*i)%12-5.5)/5.5;
        phase+=(pitch*.84+(n.glide||0)*.16)*Math.sin(pi*u)**2;
      }
      const spin=still?0:e*(i%2?.21:-.24);
      arm.rotation.z=i*2.13+spin*2+(still?0:(i%2?-1:1)*phase);
      halo.light=.41+level*1.6;
      hoopLight.light=.58+level*2.73;
    });
  });
}

// The two decks share a chassis. Long pad and chord tones use the front
// row of telescoping pipes. The upper mechanisms have their own voices.
function towers(rig){
  for(const side of [-1,1]){
    const x=side*8.01;
    const d=rig.desk(side<0?'Pad towers':'Chord towers',[x,2.17,-2.45],7.42,-side*.36,.54,
      side<0?'pad':'chords');
    const p=group(rig.root,x,0,-2.61);
    p.rotation.y=-side*.69;
    const hex=side<0?cyan:pink;
    const stand=group(p);stand.scale.x=.74;
    box(stand,steel,0,.391,0,5.99,.79,1.8);
    box(stand,luminous(hex,.57),0,.493,.92,5.86,.039,.081);
    for(let j=-15;j<=15;j++){
      const x=j*.184;
      box(stand,graphite,x,.241,.912,.125,.243,.032);
      for(const y of [.167,.216,.265,.314])box(stand,pearl,x,y,.94,.096,.014,.014);
      ball(stand,luminous(j%2?blue:hex,.55),x,.653,.922,.033);
    }
    const columns=[],first=side<0?44:48;
    const pipeBrass=surface(0xe8a554,.9,.81),keytop=surface(0xefe6d5,.09,.43);
    const tubes=new Set(['brass','vowels','mist','tape']);
    for(let i=0;i<32;i++){
      const h=1.69+Math.cos(i*.367+side)*.59+.32*Math.sin(i*.84);
      const q=group(stand,(i-15.5)*.185,.79,.36);
      q.scale.set(.5,1,.65);
      drum(q,steel,0,.37,0,.165,.74);
      drum(q,pearl,0,.68,0,.168,.11);
      for(const h of [.044,.21,.32,.61])hoop(q,pearl,0,h,0,.169,.012);
      drum(q,rubber,0,.745,0,.139,.052);
      const piston=moving(group(q));
      drum(piston,steel,0,h*.52,0,.126,h);
      const core=box(piston,luminous(hex,.32),0,h*.5,.127,.079,h,.042);
      for(const s of [-1,1])drum(piston,pearl,s*.091,h*.5,.1,.012,h);
      for(let j=1;j<=12;j++)box(piston,rubber,.009,h*j/13,.15,.111,.017,.012);
      for(const y of [h-.23,h+.05])drum(piston,pearl,0,y,0,.16,.113);
      drum(piston,luminous(hex,1.31),0,h-.09,0,.147,.14);
      const halo=glow(piston,hex,0,h,.18,.839,.28);
      const reed=group(piston,0,h+.08,0);
      const brassLip=lathe(reed,pipeBrass,0,0,0,[[.063,0],[.078,.141],[.111,.215],
        [.172,.265],[.172,.281],[.151,.274],[.09,.209],[.054,.151],[.048,.012]]);
      drum(reed,dark,0,.106,0,.055,.018);
      const collar=hoop(reed,luminous(hex,.47),0,.273,0,.163,.008);
      const bridge=group(piston);
      const string=wire(bridge,silver,vec(0,.033,.212),vec(0,h,.212),.009);
      for(const y of [.042,h])box(bridge,pearl,0,y,.174,.19,.05,.092);
      const tab=moving(group(q,0,0,.41));
      const sharp=[1,3,6,8,10].includes((first+i)%12);
      const key=box(tab,sharp?dark:keytop,0,sharp?.097:.028,sharp?.235:.4,
        sharp?.225:.336,sharp?.139:.093,sharp?.423:.779);
      columns.push({piston,core,halo,reed,brassLip,collar,bridge,string,tab,key,level:0});
    }
    rig.animate.push((t,e,still,source)=>{
      const patch=side<0?(source?.current?.voices?.pad??d.notes[0]?.patch??'strings'):'chords';
      for(const col of columns)col.level=col.attack=col.phase=0;
      for(const n of d.notes){
        const c=columns[clamp(n.pitch-first,0,columns.length-1)];
        const sweep=n.patch==='tide'?.28+.72*filterLift(n,t):1;
        const level=sweep*energy(n,Math.max(t,n.t))*smooth(1+(t-n.t)/.093);
        if(level>c.level){c.level=level;c.phase=Math.max(0,t-n.t)*(45+n.pitch*.68);}
        c.attack=Math.max(c.attack,strike(n,t));
      }
      for(const {piston,core,halo,reed,brassLip,collar,bridge,string,tab,key,level,phase,attack} of columns){
        const gate=patch==='gate',vocal=patch==='vowels'||patch==='mist';
        piston.position.y=.06+level*(gate?.28:.55);
        core.light=.19+level*1.89;
        halo.light=.12+level*.81;
        halo.finish.hex=core.finish.hex=patch==='brass'?0xff9353:vocal?violet:hex;
        reed.scale.setScalar(tubes.has(patch)?1:.0001);
        reed.rotation.x=vocal?.28+.62*level:.34;
        brassLip.finish=patch==='brass'?pipeBrass:pearl;
        collar.light=.24+level*1.38;
        bridge.position.y=patch==='strings'?0:-8;
        string.wave.set(1,patch==='strings'?.026*level:0,phase,.28);
        string.light=-level;
        tab.position.y=patch==='felt'?.038:-6;
        tab.rotation.x=.129*Math.max(attack,smooth(level*3));
        key.light=-level*.57;
      }
    });
    if(side<0)bloom(rig,p);
    else sequencer(rig,p);
  }
}

// A row of telescoping, forward-facing resonators opens for the stacked
// upper voices. The back curves carry each pitch down to the wind chest.
function bloom(rig,p){
  const d=rig.desk('Bloom horns',[-8.22,4.67,-2.89],6.44,.72,.172,'bloom');
  const horns=[];
  for(let i=0;i<16;i++){
    const x=(i-7.5)*.269,y=4.49+.994*Math.cos(i*.293);
    const stem=group(p,x,0,-.517);
    drum(stem,steel,0,2.18,0,.089,2.92);
    for(const h of [1.33,2.84,3.51])drum(stem,pearl,0,h,0,.106,.09);
    const pipe=moving(group(stem));
    bend(pipe,pearl,[[0,2.92,0],[0,y-.52,0],[0,y-.093,0],[0,y,.082],[0,y+.031,.191]],.061);
    const q=group(pipe,0,y+.031,.19);
    q.rotation.x=-.213;
    const bell=lathe(q,pearl,0,0,0,[[.058,0],[.063,.081],[.076,.144],[.121,.209],
      [.121,.22],[.065,.153],[.05,.084],[.048,0]]);
    bell.rotation.x=pi*.5;
    ring(q,steel,0,0,.22,.122,.009);
    const lip=ring(q,luminous(cyan,.31),0,0,.232,.106,.009);
    const core=ball(q,luminous(blue,.58),0,0,.134,.064);
    const aura=glow(q,cyan,0,0,.245,.929,.09);
    horns.push({pipe,lip,core,aura,level:0});
  }
  rig.animate.push(t=>{
    for(const horn of horns)horn.level=0;
    for(const n of d.notes){
      const h=horns[n.pitch-60];
      if(h)h.level=Math.max(h.level,energy(n,t)*(.52+.48*filterLift(n,t))*smooth((t-n.t)/.19));
    }
    for(const {pipe,lip,core,aura,level} of horns){
      pipe.position.y=level*.457;
      lip.light=.35+1.17*level;core.light=.68+level;aura.light=.069+level*.92;
    }
  });
}

// The pulse patch plays two offset gate patterns. Each pattern gets
// a 16-step cam wheel with independently sprung tabs and a read head.
function sequencer(rig,p){
  const d=rig.desk('Pulse sequencer',[8.2,5.12,-2.83],5.39,-.66,.064,'pulse');
  const wheels=[];
  for(const side of [-1,1]){
    const x=1.094*side,hex=side<0?pink:violet;
    for(const s of [-1,1]){
      rod(p,steel,[x+s*.62,.78,-.61],[x+s*.62,5.12,-.61],.072);
      rod(p,pearl,[x+s*.62,5.12,-.61],[x+s*.62,5.12,-.33],.091);
    }
    const g=group(p,x,5.12,-.34);
    const body=drum(g,steel,0,0,-.029,1.034,.311);
    body.rotation.x=pi/2;
    for(const r of [.35,.5,.864,.981])ring(g,pearl,0,0,.136,r,.029);
    const hub=moving(group(g,0,0,.204));
    ring(hub,luminous(hex,.88),0,0,0,.28,.021);
    for(let j=0;j<6;j++){
      const q=group(hub);q.rotation.z=j*pi/3;
      box(q,pearl,0,.184,0,.066,.212,.047);
    }
    ball(hub,graphite,0,0,0,.144,.144,.091);
    const cells=[];
    for(let j=0;j<16;j++){
      const slot=group(g);slot.rotation.z=-j*tau/16;
      const tab=moving(group(slot,0,.669,.181));
      box(tab,graphite,0,0,0,.207,.318,.11);
      const cap=box(tab,luminous(hex,.55),0,.028,.06,.134,.175,.02);
      box(tab,pearl,0,-.102,.067,.149,.024,.026);
      ball(slot,j%4===0?luminous(ice,.93):pearl,0,.919,.144,.027);
      cells.push({cap,tab});
    }
    const head=moving(group(g));
    rod(head,pearl,[0,0,.22],[0,0,.403],.041);
    box(head,pearl,0,.376,.386,.033,.675,.02);
    ball(head,luminous(ice,.92),0,.676,.386,.062);
    wheels.push({cells,head,hub});
  }
  rig.animate.push((t,e,still)=>{
    const voices=d.notes.filter(n=>t>=n.t&&t<n.t+n.dur).sort((a,b)=>a.pitch-b.pitch);
    wheels.forEach(({cells,head,hub},i)=>{
      const n=voices[i],pattern=n?.rhythm||n?.gate;
      const step=n?(t-n.t)/(n.step||n.dur/16):0;
      const pitch=n?(n.pitch-64)/12:0;
      head.rotation.z=still?0:-step*tau/16;
      hub.rotation.z=still?0:pitch*tau+step*.34;
      cells.forEach(({cap,tab},j)=>{
        const active=n&&Math.floor(step)%16===j;
        const gate=pattern?pattern[j%pattern.length]:n?.dyn||0;
        const pressure=active?gate*(1-smooth(step%1)):0;
        tab.position.z=.2+.042*gate-.049*pressure;
        cap.light=.097+gate*.44+pressure*1.67;
      });
    });
  });
}

function resonators(rig){
  const d=rig.desk('Crystal keys',[0,1.06,4.11],8.73,-.28,.6,'pluck');
  const keys=[];
  const p=group(rig.root);
  for(let i=0;i<41;i++){
    const a=(i-20)*.046,x=5.64*Math.sin(a),z=-.67+5.64*Math.cos(a), hex=i%12<6?cyan:ice;
    const q=group(p,x,0,z);
    q.rotation.y=a;
    const h=.861+.024*Math.cos(a*12);
    drum(q,dark,0,.334,0,.125,.668);
    drum(q,luminous(blue,.89),0,.211,0,.129,.083);
    box(q,steel,0,.68,0,.219,.099,1.2);
    // The key travels on two guide pins.
    for(const z of [-.39,.39])drum(q,pearl,0,(.72+h)/2,z,.034,h-.72);
    const key=moving(group(q,0,h,0));
    box(key,pearl,0,0,0,.223,.12,1.04);
    const bar=box(key,luminous(hex,.12),0,.062,0,.135,.028,.931);
    box(key,rubber,0,.081,0,.089,.017,.864);
    const bridge=group(key);
    for(const sign of [-1,1]){
      box(bridge,steel,0,.123,sign*.424,.216,.079,.094);
      rod(bridge,silver,[-.097,.167,sign*.424],[.097,.167,sign*.424],.017);
      for(const x of [-.074,.074])drum(bridge,pearl,x,.177,sign*.421,.019,.027);
      box(bridge,luminous(hex,.64),sign*.103,.067,0,.011,.014,.814);
    }
    const string=wire(bridge,silver,vec(0,.188,-.421),vec(0,.188,.421),.009);
    const pivot=vec(-.096,.174,-.0926);
    drum(bridge,pearl,pivot.x,.127,pivot.z,.021,.12);
    const link=rod(bridge,steel,pivot.toArray(),[-.061,.244,pivot.z],.011);
    const pick=ball(bridge,luminous(pink,.72),-.061,.244,pivot.z,.018,.026,.014);
    const mute=box(bridge,rubber,0,.254,.31,.097,.032,.081);
    rod(bridge,steel,[.084,.075,.31],[.084,.267,.31],.012);
    rod(bridge,steel,[.084,.263,.31],[0,.263,.31],.009);
    drum(bridge,pearl,0,.248,.31,.011,.072);
    const halo=glow(key,hex,0,.215,.439,.274,.17);
    ball(bridge,luminous(pink,.38),0,.22,-.43,.032);
    const deck=group(key);
    const plate=box(deck,{...pearl},0,.115,0,.193,.068,.865);
    plate.name='Strike plate';
    for(const side of [-1,1]){
      box(deck,steel,0,.104,side*.453,.205,.048,.041);
      for(const x of [-.071,.071])drum(deck,silver,x,.15,side*.31,.014,.011);
    }

    // Wind patches use apertures in a bank of tuned tubes. The other
    // electronic patches drive a slider through a bank of switch contacts.
    const flute=group(key);
    const tube=group(flute,0,.156,-.296);
    const pipe=drum(tube,pearl,0,.17,0,.075,.34);
    const lip=hoop(tube,luminous(ice,.39),0,.34,0,.071,.011);
    const throat=drum(tube,rubber,0,.341,0,.062,.004);
    const valve=box(flute,pearl,0,.116,.133,.135,.043,.463);
    for(let j=-1;j<2;j++)box(flute,steel,0,.091,j*.139+.128,.169,.029,.109);
    const slider=group(key);
    for(const side of [-1,1])rod(slider,silver,[side*.07,.11,-.421],[side*.07,.11,.421],.011);
    const contacts=[];
    for(let j=0;j<8;j++)contacts.push(box(slider,luminous(blue,.23),0,.092,(j-3.5)*.098,.103,.026,.056));
    const shoe=group(slider,0,.148,.31);
    box(shoe,steel,0,0,0,.174,.064,.086);
    const indicator=box(shoe,luminous(pink),0,.035,0,.126,.015,.031);

    const b=moving(group(q,0,-4,0));
    b.name='Crystal striker';
    const orb=ball(b,surface(ice,.53,.79),0,0,0,.081);
    ring(b,luminous(ice,.66),0,0,0,.079,.002).rotation.x=pi/2;
    for(const y of [-.017,.017])hoop(b,steel,0,y,0,.078,.0024);
    const aura=glow(b,cyan,0,0,.025,.246,.26);
    keys.push({h,key,bar,halo,string,pick,pivot,link,mute,bridge,deck,plate,flute,pipe,lip,throat,
      valve,slider,contacts,shoe,indicator,b,orb,aura});
  }
  for(const r of [5.02,6.27]){
    const pts=Array.from({length:23},(_,i)=>[r*Math.sin((i-11)*.086),.66,r*Math.cos((i-11)*.086)-.67]);
    bend(p,pearl,pts,.058,42);
  }

  const finishes={glass:surface(0x9fdcf0,.04,.95,14),wood:surface(0xbc6a39,.07,.51,1),
    rubber:surface(0x68479c,.03,.24,3),chime:silver,bell:pearl};
  let lastPatch='glass';
  rig.animate.push((t,e,still,source)=>{
    const patch=source?.current?.voices?.pluck??d.notes.findLast(n=>n.t<=t)?.patch??d.notes[0]?.patch??lastPatch;
    lastPatch=patch;
    const picked=patch==='wire'||patch==='mute',struck=!!finishes[patch];
    const wind=patch==='flute'||patch==='mouth';
    for(const k of keys){
      k.prev=k.next=null;k.level=k.depth=0;
      k.string.wave.y=k.string.light=0;
      k.pick.position.set(-.061,.244,-.0926);k.mute.position.y=.254;
      k.bridge.position.y=picked?0:-5;
      k.deck.position.y=struck?0:-5;
      k.flute.position.y=wind?0:-5;
      k.slider.position.y=picked||wind||struck?-5:0;
    }
    for(const n of d.notes){
      const a=t-n.t,k=keys[clamp(n.pitch-48,0,40)];
      if(a>=0&&(!k.prev||n.t>k.prev.t))k.prev=n;
      if(a<0&&(!k.next||n.t<k.next.t))k.next=n;
      const power=hit(n,t,8)*n.dyn;
      k.level=Math.max(k.level,energy(n,t));
      k.depth=Math.max(k.depth,power*smooth(a/.023));
      if(picked&&a>-.077){
        const pull=smooth(1+a/.077),release=smooth(a/.059);
        const muted=patch==='mute';
        const amp=.032*n.dyn*(a<0?pull:hit(n,t,muted?18:6));
        if(muted)k.mute.position.y-=.041*smooth((a-.023)/.036)*(1-smooth((a-.12)/.09));
        if(amp>k.string.wave.y){
          k.string.wave.set(1,amp,a<0?-1:a*(36+n.pitch*.61),.39);
          k.string.light=-power;
          const retract=smooth((a-.052)/.094);
          k.pick.position.x=-.061+(.038+.032*n.dyn)*pull*(1-release)+.115*release*(1-retract);
          k.pick.position.y=.244-.056*pull*(1-smooth(a/.035));
        }
      }
    }
    for(const [i,k] of keys.entries()){
      const {prev,next,level,depth,b,orb,aura}=k;
      const age=prev?t-prev.t:Infinity,wait=next?next.t-t:Infinity;
      const u=prev?clamp(age/prev.dur):0;
      k.key.position.y=k.h-.047*depth;
      k.halo.light=struck?0:.015+level*.38;k.bar.light=.13+level*1.8;
      between(k.link,k.pivot,k.pick.position);
      b.position.y=-4;b.scale.setScalar(1);b.rotation.z=0;aura.light=0;
      if(struck){
        k.plate.finish=finishes[patch];
        k.plate.light=-level*.141;
        // Each pitch owns a flight path normal to its strike plate. Join
        // consecutive hits with one bounce, never two intersecting balls.
        const half=.284,interval=age+wait;
        const paired=interval<2*half;
        const dt=Math.min(age,wait);
        if(dt>=half)continue;
        const f=paired?age/interval:dt/(2*half);
        const height=1.96*(paired?(interval/(2*half))**2:1)*4*f*(1-f);
        const size=.001+.999*(1-smooth((height-1.79)/.17));
        b.position.set(0,k.key.position.y+.149+.081+height,0);
        b.scale.setScalar(size);b.rotation.z=(age<wait?dt:-dt)*8.8;
        orb.finish.hex=patch==='wood'?0xffbc73:patch==='rubber'?pink:ice;
        aura.finish.hex=orb.finish.hex;aura.light=size*smooth(height/.24)*(.13+.27*level);
      }else if(wind){
        const h=(patch==='mouth'?.11:.2+.45*(1-i/40))+.126*level;
        k.pipe.scale.y=h;k.pipe.position.y=h*.5;
        k.lip.position.y=h;k.throat.position.y=h+.001;
        k.lip.light=.27+level*1.6;k.valve.position.y=.146-.041*level;
      }else if(!picked){
        const reverse=patch==='backspin',chip=patch==='chip';
        const travel=reverse?1-u:chip?Math.floor(u*7)/7:level;
        k.shoe.position.z=-.339+.678*travel;
        k.indicator.light=.37+level*1.72;
        k.contacts.forEach((c,j)=>{
          c.finish.hex=reverse?0xff9353:patch==='acid'?0x59ffc1:chip?blue:pink;
          c.light=.11+(j<=travel*7?level*1.51:0);
        });
      }
    }
  });
}


function lowEnd(rig){
  const desk=rig.desk('Bass drivers',[0,1.55,.52],5.6,.16,.24,'kick impact');
  const hex=pink;
  const p=group(rig.root,0,0,.51);p.name=desk.name;
  dais(rig,p,1.36,.268,hex);
  const q=group(p,0,1.575,0);
  q.rotation.x=-.277;
  q.scale.setScalar(1.1);
  const body=drum(q,steel,0,0,-.211,1,.76);body.rotation.x=pi/2;
  for(const r of [.67,.8,.95])ring(q,r===.8?luminous(hex):pearl,0,0,.21,r,.039);
  ring(q,rubber,0,0,.25,.69,.092);
  for(let j=0;j<12;j++){
    const a=j*pi/6;
    const x=.966*Math.sin(a),y=.966*Math.cos(a);
    ball(q,rubber,x,y,.24,.044,.044,.021);
    ball(q,pearl,x,y,.252,.031,.031,.014);
    box(q,black,x,y,.265,.034,.008,.004).rotation.z=a;
  }
  for(const z of [-.53,-.449,.061])ring(q,pearl,0,0,z,.991,.026);
  const cone=moving(group(q));
  const fabric=surface(0x232332,.22,.53,11);
  const membrane=lathe(cone,fabric,0,0,.19,[[0,0],[.36,.01],[.629,.108],[.67,.141]]);
  membrane.rotation.x=pi/2;
  for(let j=0;j<7;j++){
    const u=j/7;
    ring(cone,steel,0,0,.209+.091*u,.382+.249*u,.009);
  }
  const cap=lathe(cone,fabric,0,0,.27,Array.from({length:17},(_,i)=>{
    const a=i*pi/32;
    return [.316*Math.sin(a),.21*Math.cos(a)];
  }));
  cap.rotation.x=pi/2;
  // Close the step between the cone and its raised dust cap.
  rod(cone,fabric,[0,0,.19],[0,0,.3],.313);
  for(const s of [-1,1]){
    const cheek=group(p,s*.687,.299,-.034);
    drum(cheek,steel,0,.159,0,.132,.332,.095);
    drum(cheek,pearl,0,.038,0,.144,.047);
    rod(cheek,steel,[0,.241,0],[s*.1,.59,-.153],.094);
    ring(cheek,pearl,0,.267,.087,.059,.009);
    ball(cheek,steel,0,.267,.082,.058,.058,.026);
  }
  for(const r of [.231,.267,.29])ring(cone,pearl,0,0,.274+.209*Math.sqrt(1-(r/.316)**2),r,.006);
  const edge=ring(cone,luminous(hex),0,0,.34,.314,.027);
  const halo=glow(cone,hex,0,0,.512,2.56,.38);
  const meters=[];
  for(let j=0;j<36;j++){
    const a=j*tau/36;
    const socket=group(q,.88*Math.sin(a),.88*Math.cos(a),.203);
    socket.rotation.z=-a;
    box(socket,rubber,0,0,0,.091,.094,.05);
    box(socket,steel,0,0,.023,.081,.081,.019);
    const meter=moving(box(q,luminous(hex,.38),.88*Math.sin(a),.88*Math.cos(a),.241,.064,.061,.028));
    meter.rotation.z=-a;meters.push(meter);
  }
  const shock=moving(ring(q,luminous(ice),0,0,.23,.996,.013));
  rig.animate.push((t,e,still,source)=>{
    const bins=still?null:source?.engine?.spectrum?.('kick');
    let pulse=0,impact=0;
    for(const n of desk.notes){
      const a=t-n.t;
      if(n.track==='impact')impact=Math.max(impact,hit(n,t,4));
      pulse=Math.max(pulse,hit(n,t,9)*smooth(a/.018));
    }
    if(bins)pulse=Math.max(pulse,.83*(Math.max(bins[1],bins[2],bins[3])/255)**2);
    // Keep the rubber surround fixed as the diaphragm flexes.
    cone.scale.z=1-.57*pulse;
    cone.position.z=.331*(1-cone.scale.z);
    edge.light=1+1.57*pulse;halo.light=.27+.98*pulse;
    shock.scale.x=shock.scale.y=1+.12*Math.sin(Math.PI*impact);
    shock.light=.23+1.6*impact;
    meters.forEach((m,j)=>m.light=.3+1.72*smooth(34*pulse-j));
  });
}

// Spun steel shells under coated heads, and cymbals of cast bronze.
const shellMetal=surface(0xa9adb6,.93,.8),coated=surface(0xb5b1a6,0,.2,5),cymbalBronze=surface(0x9c7434,.95,.87,6);
function kit(rig){
  for(const side of [-1,1]){
    const x=side*7.014,hex=side<0?pink:cyan;
    const desk=rig.desk(side<0?'Pulse drums':'Metal percussion',[x,1.3,2.41],5.84,-side*.72,.47,
      side<0?'clap snap tom':'hat open crash shaker');
    const p=group(rig.root,x,0,2.41);p.rotation.y=-side*.74;
    for(const [i,track] of desk.tracks.entries()){
      const q=group(p,(i-(desk.tracks.length-1)/2)*1.29,0,i%2?-.42:.41);
      const h=i%2?1.79:1.31;
      dais(rig,q,.639,.235,hex);
      // A telescoping column: flange, outer tube, clamp and polished inner
      // tube. One lamp sits between two collars, fed by a lead from below.
      const joint=h*.57;
      drum(q,steel,0,.262,0,.235,.03);
      for(let j=0;j<6;j++)ball(q,silver,.195*Math.cos(j*pi/3),.281,.195*Math.sin(j*pi/3),.017,.011,.017);
      drum(q,graphite,0,joint/2+.12,0,.128,joint-.24);
      drum(q,pearl,0,(joint+h)/2,0,.093,h-joint);
      drum(q,luminous(hex,.72),0,.42,0,.139,.045);
      for(const y of [.382,.458])drum(q,pearl,0,y,0,.15,.03);
      drum(q,rubber,0,joint,0,.15,.11);
      for(const y of [-.043,.043])hoop(q,pearl,0,joint+y,0,.15,.008);
      rod(q,silver,[.14,joint,.03],[.2,joint,.045],.018);
      rod(q,steel,[.2,joint+.02,.045],[.215,joint-.13,.05],.015);
      ball(q,rubber,.216,joint-.14,.05,.024);
      bend(q,rubber,[[-.05,h-.16,.15],[-.09,h-.3,.23],[-.13,joint+.05,.22],[-.12,joint-.15,.17],[-.1,.36,.2],[-.13,.279,.31]],.013);
      ball(q,steel,-.13,.274,.31,.032,.02,.032);
      const skin=moving(group(q,0,h,0));
      if(side<0){
        drum(skin,shellMetal,0,-.03,0,.482,.62,.611);
        drum(skin,coated,0,.267,0,.606,.08);
        for(let j=0;j<10;j++){
          const a=j*tau/10;
          const lug=group(skin,0,0,0);lug.rotation.y=a;
          rod(lug,pearl,[0,-.284,.519],[0,.301,.626],.019);
          for(const y of [-.243,.268])drum(lug,steel,0,y,y<0?.527:.627,.032,.092);
          ball(lug,silver,0,.32,.625,.023);
        }
        for(const h of [-.302,-.259,.16,.246])hoop(skin,steel,0,h,0,.551+.211*h,.015);
      }else{
        // Only a hi-hat has a pair. The others hang alone from the post.
        for(const y of track==='hat'?[.104,.297]:[.297]){
          const plate=lathe(skin,cymbalBronze,0,y,0,[[.026,.114],[.084,.109],
            [.119,.087],[.162,.034],[.399,.011],[.601,0],[.61,-.015],[.583,-.021],[.151,.015],[.033,.075]]);
          if(y<.2)plate.rotation.x=pi;
          for(const r of [.241,.343,.456,.526,.561])hoop(skin,steel,0,y+(y<.2?-1:1)*(.036-r*.06),0,r,.004);
        }
        drum(skin,silver,0,.225,0,.034,.5);
        drum(skin,rubber,0,.425,0,.054,.037);
        drum(skin,silver,0,.453,0,.045,.022);
      }
      const rim=hoop(skin,luminous(hex),0,side<0?.304:.288,0,side<0?.603:.596,side<0?.024:.012);
      const aura=glow(skin,hex,0,.448,.17,2.81,side<0?.36:.2);
      // Bring the arm up behind the rim. The cymbal striker lands
      // off-centre to clear the retaining nut and the raised bell.
      const mount=group(q,side>0?.29:0,h+.472,-.771);
      rod(q,steel,[0,.209,0],[mount.position.x,.283,-.771],.043);
      rod(q,steel,[mount.position.x,.283,-.771],mount.position.toArray(),.043);
      ball(mount,pearl,0,0,0,.104);
      for(const x of [-.089,.089])ring(mount,pearl,x,0,0,.072,.012).rotation.y=pi/2;
      const hammer=moving(group(mount));
      rod(hammer,silver,[0,0,0],[0,0,.74],.027);
      for(let j=0;j<5;j++)rod(hammer,steel,[0,0,.113+j*.054],[0,0,.139+j*.054],.039);
      ball(hammer,luminous(hex,.8),0,0,.74,.114);
      drum(hammer,steel,0,0,.632,.05,.05).rotation.x=pi/2;
      rig.animate.push(t=>{
        let v=0,attack=0,tuning=0;
        for(const n of desk.notes)if(n.track===track){
          v=Math.max(v,hit(n,t,8)*n.dyn*smooth((t-n.t)/.038));
          if(n.t<=t&&n.t+n.dur>=t)tuning=n.tune||0;
          attack=Math.max(attack,strike(n,t));
        }
        const height=side>0?.319:.307;
        skin.scale.y=2**(-tuning/12);
        skin.position.y=h-height*(skin.scale.y-1)-.056*v;
        skin.rotation.z=side*v*.097;
        hammer.rotation.x=-.91+(.91+Math.asin((.472-.114-height)/.74))*attack;
        rim.light=(side<0?.62:.5)+1.86*v;aura.light=.05+v*1.5;
      });
    }
  }
}

function lasers(rig){
  const d=rig.desk('Laser array',[0,4.58,-3.37],20,.06,.178,'rise wash');
  const heads=[];
  for(const side of [-1,1]){
    // High enough to be seen over the racks in front.
    const y=7.5;
    const p=group(rig.root,side*6.69,0,-6.9);
    dais(rig,p,.48,y-.18,blue);
    const hex=side<0?cyan:pink;
    const pivot=moving(group(p,0,y,0));
    pivot.name='Laser head';
    ball(pivot,steel,0,0,0,.293);
    drum(pivot,black,0,.17,0,.232,.29);
    drum(pivot,luminous(hex,1.52),0,.33,0,.21,.046);
    for(const h of [.122,.173,.224,.275,.313])hoop(pivot,pearl,0,h,0,.231,.012);
    for(const sign of [-1,1]){
      rod(p,pearl,[sign*.32,y-.289,0],[sign*.32,y,0],.043);
      rod(p,steel,[sign*.34,y,0],[sign*.24,y,0],.088);
    }
    const halo=glow(pivot,hex,0,.42,0,3.46,.86);
    const mist=beam(pivot,hex,0,5.7,0,3,11.4,pi,.23);
    // Keep all beams well behind the players. Only the centre ray
    // idles between phrases, the outer pair open up on fills and builds.
    const rays=[-1,0,1].map(k=>{
      const arm=group(pivot,0,.34,0);
      const line=beam(arm,hex,0,8,0,.22,16,pi,.5);
      const trail=beam(arm,hex,0,7.5,0,.51,15,pi,.18);
      return {line,trail,arm,k};
    });
    heads.push({pivot,rays,halo,mist,side});
  }
  rig.animate.push((t,e,still,source)=>{
    let kick=0,accent=0,rise=0,melody=0;
    for(const n of source?.notes||[]){
      const a=t-n.t;
      if(a<0||a>n.dur+.56)continue;
      const strength=smooth(a/.036)*n.dyn;
      if(n.track==='kick'||n.track==='impact')kick=Math.max(kick,hit(n,t,6)*strength);
      if(['clap','snap','tom','crash','spark'].includes(n.track))accent=Math.max(accent,hit(n,t,5)*strength);
      if(['lead','pluck','chop'].includes(n.track))melody+=hit(n,t,3)*Math.sin(n.pitch*pi/6)*strength;
    }
    for(const n of d.notes)rise=Math.max(rise,hold(n,t,.47)*(n.track==='rise'?clamp((t-n.t)/n.dur):hit(n,t,.83)*smooth((t-n.t)/.11)));
    rig.surfaces.uniforms.show.value.set(still?0:e*1.37+melody*.27,
      still?0:kick*.69,still?0:accent*.72,still?0:rise);
    for(const {pivot,rays,halo,mist,side} of heads){
      const sweep=still?0:Math.sin(e*.87)*.193;
      const level=still?.18:clamp(.39*kick+.49*accent+rise+.17*Math.abs(melody));
      const spread=.088+(still?0:.045*Math.sin(e*1.75)+.143*rise);
      pivot.rotation.z=side*(.204+sweep+(still?0:melody*.081));
      pivot.rotation.x=-.172+(still?0:.095*Math.sin(e*1.53+side));
      mist.light=.25+.4*level;halo.light=.52+level;
      for(const {line,trail,arm,k} of rays){
        arm.rotation.z=k*spread;
        line.light=k?smooth((level-.31)/.56)*1.78:.97+1.51*level;
        trail.light=.27*line.light;
      }
    }
  });
}

export function club(rig){
  city(rig);oscillator(rig);towers(rig);resonators(rig);
  lowEnd(rig);kit(rig);synthInstruments(rig);lasers(rig);
}
