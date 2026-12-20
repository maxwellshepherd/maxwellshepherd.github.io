import {keytops} from './keytops.js';
import * as T from '../vendor/three.module.min.js';
import {surface,gold,brass,silver,bronze,dark,black,ivory,oak,walnut,copper,amber,cream} from './materials.js';
import {pi,tau,clamp,vec,wire,part,group,moving,box,drum,ball,ring,hoop,rod,lathe,carve,bend,glow,shade,beam} from './rig.js';
import {hold,hit,energy,smooth} from './motion.js';
import {strings,winds,brassSection,percussion} from './orchestra.js';

const velvet=surface(0x14384a,.13,.32,3),floor=surface(0x8f4926,.057,.67,2);
const wine=surface(0x660e14,.12,.54,3);

// Continuous hanging fabric. The gathering is tighter at the rail,
// with heavier folds and a slightly scalloped hem near the floor.
function curtain(){
  const geom=new T.PlaneGeometry(22.8,13.8,856,21);
  const p=geom.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),u=(6.9-y)/13.8;
    const a=x*11.96+.45*Math.sin(x*2.1)+u*(.84*Math.sin(x*1.36)+.47*Math.sin(x*4.6));
    const fold=Math.sin(a)+.21*Math.cos(2*a+.53)+.056*Math.sin(3*a-.11);
    const gather=.124+.087*u+.036*Math.sin(x*2.8);
    p.setXYZ(i,x,y+u*u*.069*Math.cos(a),gather*fold);
  }
  geom.computeVertexNormals();
  return geom;
}
function sconce(p){
  // Fluted opal cylinders seated in turned brass cups.
  for(let j=-2;j<=2;j++){
    const h=1.26-Math.abs(j)*.21,x=j*.24;
    const y=4.34-h*.5;
    drum(p,cream,x,4.34,.79,.068,h);
    for(const s of [-1,1]){
      const end=4.34+s*h*.5;
      drum(p,brass,x,end,.79,.085,.05);
      hoop(p,gold,x,end+s*.022,.79,.089,.009);
    }
    for(const s of [-1,1])drum(p,bronze,x+s*.056,4.34,.835,.007,h);
    drum(p,brass,x,(y+3.43)/2,.79,.048,y-3.43);
    ball(p,gold,x,4.34+h/2+.068,.79,.028,.061,.028);
    ball(p,gold,x,3.428,.79,.067,.061,.067);
  }
  box(p,brass,0,3.42,.547,1.29,.071,.526);
  for(const side of [-1,1]){
    bend(p,brass,[[side*.52,3.43,.71],[side*.502,3.29,.48],[side*.39,3.24,.29]],.03);
  }
  glow(p,0xff993f,0,4.5,.99,4.7,.73);
}

function architecture(rig){
  const root=rig.root;
  // Curved apron with a gilded edge, worn timber and inset footlights.
  drum(root,walnut,0,-.44,-4,12.43,.8);
  drum(root,floor,0,-.06,-4,12.44,.12).name='Concert floor';
  for(const r of [12.4,11.33,11.26,10.4])hoop(root,gold,0,.005,-4,r,.021);
  for(let i=-16;i<=16;i++){
    const a=i*.063,x=11.62*Math.sin(a),z=-4+11.62*Math.cos(a);
    drum(root,brass,x,.025,z,.136,.05);
    hoop(root,bronze,x,.049,z,.137,.014);
    hoop(root,gold,x,.067,z,.105,.01);
    ball(root,cream,x,.069,z,.092,.055,.092);
    glow(root,0xff9539,x,.16,z,1.04,.67);
  }
  for(const [z,y] of [[-.28,.65],[-2.62,1.44],[-5.08,2.21]]){
    box(root,walnut,0,(y-.08)/2,z-3.6,21,y-.08,7.2);
    box(root,floor,0,y-.04,z-3.59,21,.08,7.2);
    for(const h of [.11,.54])box(root,brass,0,y-h,z+.018,21,.035,.04);
    for(let i=-12;i<=12;i++){
      box(root,bronze,i*.84,y-.32,z+.02,.07,.38,.06);
      const mount=group(root,i*.84+.42,y-.3,z+.044);
      ring(mount,bronze,0,0,0,.09,.017);
      ring(mount,gold,0,0,.019,.063,.009);
      ball(mount,black,0,0,0,.084,.084,.028);
      ball(mount,amber,0,0,.027,.052,.052,.031);
      for(const sign of [-1,1])ball(mount,brass,sign*.126,0,.002,.012);
      glow(root,0xff7d27,i*.84+.42,y-.3,z+.08,.78,.57);
    }
  }
  box(root,velvet,0,6,-10,29,24,.5);
  part(root,curtain(),surface(0x103546,.018,.12,12),0,8.84,-9.24);
  for(const side of [-1,1]){
    box(root,velvet,side*12,6,0,.6,24,28);
    // Recessed panelling below the galleries.
    for(let j=0;j<12;j++){
      const wall=group(root,side*10.792,1.21,-9.22+j*1.577);
      wall.rotation.y=-side*pi/2;
      box(wall,walnut,0,0,0,1.578,2.91,.186);
      box(wall,velvet,0,0,.103,1.344,2.331,.084);
      for(const x of [-.679,.679])box(wall,brass,x,0,.153,.03,2.397,.034);
      for(const y of [-1.18,1.18])box(wall,brass,0,y,.153,1.354,.036,.034);
      for(const h of [.415,.623,.825])ring(wall,bronze,0,0,.151,.33,.018).scale.y*=h/.33;
    }
    for(let i=0;i<4;i++){
      const p=group(root,side*11.3,0,-7.7+i*4.7);
      p.rotation.y=-side*pi/2;
      box(p,walnut,0,6,0,4.65,15,.45);
      box(p,velvet,0,6,.2,4.3,13,.18);
      for(const x of [-1.83,1.83]){
        box(p,brass,x,6,.34,.075,13,.09);
        drum(p,brass,x,6,.56,.14,13);
      }
      for(let j=-3;j<=3;j++){
        const h=4.6-Math.abs(j)*.36;
        box(p,j%2?gold:brass,j*.34,6,.4,.055,h,.095);
      }
      sconce(p);
      for(let j=-6;j<=6;j++){
        const x=j*.348;
        box(p,velvet,x,2.908,1.204,.314,.29,.018);
        box(p,brass,x+.161,2.908,1.218,.016,.327,.024);
        const boss=box(p,gold,x,2.908,1.222,.107,.107,.026);
        boss.rotation.z=pi*.25;
        ball(p,bronze,x,2.908,1.244,.039,.039,.016);
      }
      box(p,walnut,0,2.9,.65,4.7,.55,1.1);
      for(const y of [2.69,3.11])box(p,gold,0,y,1.17,4.7,.055,.04);
    }
    for(const x of [3.6,7.55,10.24]){
      const p=group(root,side*x,0,-8.2+(x>9?1.9:0));
      drum(p,walnut,0,6,0,.42,14);
      for(let j=-3;j<=3;j++){
        const a=j*.45;
        drum(p,j%2?brass:bronze,Math.sin(a)*.4,6,Math.cos(a)*.4,.075,14);
      }
      for(const y of [2.1,2.25,3.38,8.14,8.29,8.55,11.5]){
        drum(p,gold,0,y,0,.54,.103);
        drum(p,bronze,0,y+.12,0,.49,.125);
      }
    }
    for(const i of [0,1,2]){
      const x=side*(9.9-i*2.9);
      beam(root,i===1?0x6cc4ff:0xffb85d,x*.7,5+i*.55,-2.5+i*1.75,5.3,15,-side*.39,.32);
      glow(root,0xffa342,x*.76,7.6,-5,5,.31);
    }
  }
  // Concentric brass ribs high over the organ loft.
  for(const r of [7.4,7.58,8.03,8.18,10.8,11.05]){
    ring(root,r===7.58?amber:brass,0,2.9,-8.61,r,.052);
  }
  for(let i=-36;i<=36;i++){
    const a=i*.041;
    rod(root,gold,[7.57*Math.sin(a),2.9+7.57*Math.cos(a),-8.61],
      [8.06*Math.sin(a),2.9+8.06*Math.cos(a),-8.61],.021);
  }
}

function organ(rig){
  const desk=rig.desk('Pipe organ',[0,5.05,-6.58],10.2,-.14,.16,
    'organ organ_soft organ_arp organ_pedal sub boom shimmer riser pad');
  const root=rig.root;
  const pipes=[];
  for(let i=-36;i<=36;i++){
    const x=i*.244, a=Math.abs(i);
    const h=a<14?6.91-a*.29:a<29?2.96+(a-14)*.266:5.33-(a-29)*.38;
    const z=-7.48+.48*Math.cos(i*.34);
    const p=group(root,x,2.24,z);
    const m=a<14?gold:silver;
    drum(p,m,0,h*.5+.43,0,.115,h-.86);
    drum(p,brass,0,.48,0,.045,.88,.112);
    for(const y of [h-.18,1.32,.91])drum(p,brass,0,y,0,.122,.065);
    box(p,black,0,1.14,.101,.123,.216,.021);
    box(p,m,0,1.28,.117,.154,.052,.05);
    drum(p,dark,0,h+.002,0,.095,.005);
    const lip=moving(box(p,brass,0,1.04,.116,.14,.048,.043));
    const aura=moving(glow(p,0xffaf38,0,1.37,.16,1.6,0));
    pipes.push({lip,aura,level:0,height:h});
  }
  for(const side of [-1,1]){
    for(const i of [0,1,2]){
      const x=side*(2.78+i*2.78);
      ball(root,cream,x,2.64,-6.29,.093);
      glow(root,0xff9f3e,x,2.73,-6.23,3.7,.39);
      beam(root,0xff963b,x,5.21,-6.6,2.44,5.16,pi,.54);
    }
  }
  box(root,walnut,0,2.7,-5.9,4.3,.97,.99);
  for(let i=0;i<3;i++){
    box(root,black,0,3.063+i*.15,-5.34-i*.195,3.084,.072,.31);
    box(root,brass,0,3.069+i*.15,-5.18-i*.195,3.084,.016,.014);
    box(root,wine,0,3.164+i*.15,-5.46-i*.195,3.053,.038,.034);
  }
  box(root,oak,0,2.292,-5.182,3.133,.097,.562);
  box(root,walnut,0,3.424,-5.929,4.319,.624,.313);
  for(const h of [3.69,3.739])box(root,brass,0,h,-5.763,4.335,.021,.041);
  for(const side of [-1,1])box(root,walnut,side*1.81,3.13,-5.59,.58,.942,.83);
  pipes.sort((a,b)=>b.height-a.height);
  for(const side of [-1,1]){
    for(const h of [2.68,2.78,3.514,3.583]){
      box(root,brass,side*1.817,h,-5.174,.561,.024,.017);
    }
    for(const x of [1.536,2.101]){
      drum(root,brass,x*side,3.138,-5.167,.019,.858);
    }
  }
  const manuals=[];
  const pedals=keyboard(root,0,2.39,-5.19,24,55,.148,.43);
  for(const side of [-1,1]){
    const bank=group(root,side*1.82,3.3,-5.272);
    box(bank,oak,0,0,0,.54,.79,.27);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      rod(bank,black,[i*.148,j*.193,.108],[i*.148,j*.193,.241],.036);
      ring(bank,brass,i*.148,j*.193,.161,.053,.009);
      ball(bank,ivory,i*.148,j*.193,.246,.054,.054,.022);
      ring(bank,bronze,i*.148,j*.193,.264,.028,.002);
    }
  }
  for(let i=0;i<3;i++)manuals.push(keyboard(root,0,3.13+i*.15,-5.34-i*.195,36,96,.085,.23));
  rig.animate.push(t=>{
    for(const p of pipes)p.level=0;
    pedals.reset();
    for(const keys of manuals)keys.reset();
    for(const n of desk.notes){
      const i=clamp(n.pitch-24,0,72),level=energy(n,t),keyDown=hold(n,t,.06);
      const j=n.track==='organ_soft'?1:n.track==='organ_arp'?2:0;
      if(n.track==='organ_pedal')pedals.down(n.pitch,keyDown);
      else if(n.track.startsWith('organ'))manuals[j].down(n.pitch,keyDown);
      if(['riser','boom','shimmer'].includes(n.track)){
        const a=clamp((t-n.t)/n.dur);
        pipes.forEach((p,k)=>p.level=Math.max(p.level,level*(.5+.5*Math.sin(k*.31-a*11))));
      }else pipes[i].level=Math.max(pipes[i].level,level);
    }
    for(const p of pipes){
      p.lip.position.y=1.04+p.level*.14;p.lip.light=-p.level;p.aura.light=p.level*1.6;
    }
  });
}

const colourOnPress=hex=>hex===black.hex?0x67402a:0xffd18d;
const white=p=>![1,3,6,8,10].includes(p%12);
function keyboard(g,x,y,z,lo,hi,w,len){
  const keys=new Map();
  let count=0;
  for(let p=lo;p<=hi;p++)if(white(p))count++;
  let left=x-count*w/2;
  for(let p=lo;p<=hi;p++){
    const natural=white(p),cx=left+(natural?w*.5:0);
    const key=moving(group(g,cx,y,z-len/2));
    // Leave a mortise on the back of the natural wherever a sharp
    // descends. Their pivots move independently, even in adjacent chords.
    const material={...(natural?ivory:black)};
    const body=natural?box(key,material,0,0,len*.835,w*.965,w*.9,len*.33)
      :box(key,material,0,w*.86,len*.32,w*.56,w*1.15,len*.64);
    if(natural)left+=w;
    if(natural){
      const l=p>lo&&!white(p-1)?.307:0,r=p<hi&&!white(p+1)?.307:0;
      box(key,material,w*(l-r)/2,0,len*.335,w*(.965-l-r),w*.9,len*.67);
      box(key,material,0,w*.222,len*1.008,w*.971,w*.429,len*.026);
    }else{
      box(key,surface(0x1e1917,.11,.67),0,w*1.43,len*.31,w*.474,w*.06,len*.606);
    }
    const colour=body.finish.hex;
    keys.set(p,{key,body,colour});
  }
  return {keys,
    reset(){
      for(const {key,body,colour} of keys.values()){
        key.rotation.x=0;body.light=0;body.finish.hex=colour;
      }
    },
    down(p,e){
      const obj=keys.get(p);if(!obj||!e)return;
      obj.key.rotation.x=.11*Math.min(1,e*3);
      obj.body.finish.hex=colourOnPress(obj.colour);
      obj.body.light=Math.min(.18,e*.2);
    }};
}

// A separate keytop, front lip and key stick for each natural. Sharing
// the four notch profiles keeps the entire 88-key action instanced.
function grandAction(p,rig){
  const {profile,raised,beds}=keytops(),keys=new Map();
  const keytop=surface(0xf4ebd8,.018,.51),stick=surface(0xd9bf97,.04,.31,1);
  const sharp=surface(0x0a090c,.08,.37),felt=surface(0x692529,.03,.16,5);
  const w=.059;
  const pivotZ=1.248;
  let left=-26*w;
  for(let pitch=21;pitch<=108;pitch++){
    const natural=white(pitch);
    const g=moving(group(p,left+(natural?w/2:0),1.31,pivotZ));
    g.name='Piano key '+pitch;
    let cap;
    if(natural){
      const [base,top]=profile(pitch>21&&!white(pitch-1),pitch<108&&!white(pitch+1));
      part(g,base,stick,0,-.026,0).rotation.x=-pi/2;
      cap=part(g,top,keytop,0,.017,0);
      cap.rotation.x=-pi/2;
      box(g,keytop,0,-.005,.421,.054,.041,.005);
      left+=w;
    }else{
      cap=part(g,raised,sharp,.013,0,0);
      cap.rotation.y=-pi/2;
    }
    keys.set(pitch,{g,cap,natural,force:0});
  }
  rig.keyShapes=new Set([raised,...Array.from(beds.values()).flat()]);
  box(p,felt,0,1.376,1.265,3.078,.015,.018);
  box(p,black,0,1.237,1.434,3.09,.027,.487);
  box(p,black,0,1.249,1.662,3.17,.031,.021);
  box(p,brass,0,1.24,1.676,3.209,.004,.008);
  return {
    reset(){for(const k of keys.values())k.force=0;},
    down(n,t){
      const key=keys.get(n.pitch);
      if(!key)return;
      const a=t-n.t,travel=.086-.043*n.dyn;
      const push=smooth(1+a/travel)*(1-smooth((a-n.dur)/.081));
      const stop=a<0?0:.034*Math.sin(Math.min(.056,a)*pi/.056)*hit(n,t,18);
      key.force=Math.max(key.force,push*(1+stop));
    },
    apply(){
      for(const {g,cap,natural,force} of keys.values()){
        g.rotation.x=force*(natural?.058:.068);
        cap.light=-force*(natural?.042:.076);
      }
    }
  };
}

function piano(rig){
  const desk=rig.desk('Grand piano',[0,1.22,3.35],5.37,-.65,.63,'piano piano_low piano_mel');
  const p=group(rig.root,0,0,3.14);p.rotation.y=-.32;
  const action=rig.detail(desk,'Piano action',p.localToWorld(vec(-.067,1.772,.451)).toArray(),.683,.491,.82);
  action.inside=true;
  action.aperture=3.3;
  const lacquer=surface(0x0e0b0e,.12,.966,9);
  shade(p,0,0,-.18,5.4,5.4,.86);
  // Tapered legs, ferrules, forked castors and a three-pedal lyre.
  for(const [x,z] of [[-1.49,1.02],[1.49,1.02],[-.79,-1.95]]){
    lathe(p,lacquer,x,0,z,[[.071,.19],[.073,.28],[.114,.938],[.14,.967],[.141,1.102]]);
    drum(p,brass,x,.209,z,.086,.083,.078);
    for(const y of [.176,.241,.955,.997,1.032])hoop(p,gold,x,y,z,y<.5?.083:.141,.007);
    const wheel=group(p,x,.073,z);
    wheel.rotation.y=.28+x*.17;
    rod(wheel,bronze,[-.052,0,0],[.052,0,0],.071);
    rod(wheel,silver,[-.08,0,0],[.08,0,0],.018);
    for(const s of [-1,1]){
      box(wheel,brass,s*.061,.049,0,.017,.123,.065);
      ball(wheel,gold,s*.082,0,0,.008,.016,.016);
      ring(wheel,brass,s*.05,0,0,.066,.007).rotation.y=pi/2;
    }
    shade(p,x,0,z,.7,.72);
  }
  for(const s of [-1,1]){
    drum(p,lacquer,.218*s,.647,.86,.038,.696,.061);
    for(const y of [.326,.954])drum(p,gold,.218*s,y,.86,.058,.028);
    rod(p,brass,[.216*s,.31,.845],[.29*s,1.06,.156],.014);
  }
  for(let i=-1;i<=1;i++){
    rod(p,brass,[i*.122,1.056,.78],[i*.12,.18,.9],.012);
    const lever=group(p,i*.12,.168,.87);
    lever.rotation.x=.111;
    box(lever,brass,0,0,.141,.046,.042,.313);
    ball(lever,gold,0,.006,.287,.05,.022,.093);
    box(p,black,i*.12,.18,.971,.078,.072,.015);
  }
  box(p,lacquer,0,.231,.86,.565,.19,.203);
  for(const y of [.144,.309])box(p,brass,0,y,.86,.567,.012,.209);
  const body=new T.Shape();
  body.moveTo(-1.68,-1.11);body.lineTo(1.68,-1.11);body.lineTo(1.68,.08);
  body.bezierCurveTo(1.68,1.1,.38,.55,.21,1.76);
  body.bezierCurveTo(.07,2.84,-1.68,2.68,-1.68,1.98);body.closePath();
  // Leave a real opening in the plate and soundboard for the hammer
  // assembly. The lid uses the same outer contour without this opening.
  const rim=body.clone();
  const well=new T.Path();
  well.moveTo(-1.56,-.233);
  well.lineTo(1.56,-.233);well.lineTo(1.56,-.721);
  well.lineTo(-1.56,-.721);well.closePath();
  rim.holes.push(well);
  function plate(parent,m,x,y,z,thick,s){
    const a=carve(parent,m,x,y,z,parent===p?rim:body,thick,.012);a.rotation.x=-pi/2;
    a.scale.set(s,s,1);return a;
  }
  plate(p,lacquer,0,1.08,0,.56,1);
  plate(p,brass,0,1.65,0,.012,.984);
  plate(p,oak,0,1.677,0,.009,.967);
  const courses=[];
  desk.courses=courses;
  const felt=surface(0x85202b,.01,.22,5),wool=surface(0xede0bf,.012,.24,5);
  box(p,surface(0x171013,.02,.11,5),0,1.524,.47,3.096,.085,.47);
  box(p,brass,0,1.719,.809,3.096,.054,.275);
  box(p,felt,0,1.751,.696,3.052,.017,.054);
  box(p,walnut,0,1.595,.671,3.079,.047,.058);
  for(const s of [-1,1]){
    box(p,brass,s*1.53,1.718,.459,.051,.068,.523);
    box(p,walnut,s*1.532,1.625,.465,.047,.144,.497);
  }
  // Separate, nearly parallel banks with the wound basses passing
  // over the plain wire behind the dampers. Measure every contact from
  // the bridge line so spacing doesn't drift on the short treble strings.
  for(const bass of [true,false]){
    const x=bass?-1.106:.523,width=bass?.781:1.966;
    box(p,gold,x,bass?1.797:1.751,.741,width,bass?.101:.021,.117);
    box(p,felt,x,bass?1.833:1.767,.711,width,.019,.035);
    rod(p,brass,[x-width*.5,bass?1.765:1.695,.694],[x+width*.5,bass?1.765:1.695,.694],.014);
  }
  const throwAngle=.246,arm=.174,strikeZ=.469;
  const wound={...copper,grain:-1},plain={...silver,grain:-1};
  const bridges=[[],[]];
  for(let k=0;k<88;k++){
    const bass=k<25;
    const x=(k-43.5)*.031+(bass?-.137:.137),slope=bass?.198:-.258;
    const len=bass?2.83-.024*k:2.49-1.93*(k-25)/62;
    const wires=[],count=k<11?1:bass?2:3,y=bass?1.853:1.778;
    const gauge=k<11?.0049:bass?.0033:.002;
    const at=z=>x+(.712-z)*slope;
    const endZ=.712-len;
    const angle=-Math.atan(slope);
    const bridgeZ=endZ+.067;
    bridges[+bass].push([at(bridgeZ),y-gauge-.012,bridgeZ]);
    const bridge=group(p,at(bridgeZ),0,bridgeZ);
    const height=y-gauge-.022-1.69;
    box(bridge,walnut,0,1.69+height*.5,0,.035,height,.05).rotation.y=angle;
    for(let j=0;j<count;j++){
      const dx=(j-(count-1)*.5)*.0087;
      const foot=vec(x+dx,y,.712),hitch=vec(at(endZ)+dx,y,endZ);
      const string=wire(p,bass?wound:plain,foot,hitch,gauge);
      wires.push(string);
      const pinZ=.772+j*.035,pinX=x+(j-(count-1)*.5)*.013;
      rod(p,bass?wound:plain,foot.toArray(),[pinX,y,pinZ],gauge);
      drum(p,silver,pinX,y-.001,pinZ,.007,.048);
      hoop(p,bass?copper:gold,pinX,y+.003,pinZ,.008,.002);
      box(p,bronze,pinX,y+.023,pinZ,.008,.002,.003).rotation.y=k*.55;
      drum(p,gold,hitch.x,(y+1.69)*.5,hitch.z,.0037,y-1.678);
    }
    const pad=moving(group(p,at(.327),y+gauge,.327));
    pad.rotation.y=angle;
    if(k<68){
      box(pad,wool,0,.006,0,.024,.012,.105);
      box(pad,felt,0,.014,0,.025,.004,.111);
      box(pad,black,0,.028,0,.026,.024,.117);
      box(pad,walnut,0,.04,0,.021,.002,.098);
      for(const z of [-.036,.036])ball(pad,brass,0,.042,z,.003,.0014,.003);
      drum(pad,silver,-.014,-.032,.004,.002,.116);
    }

    // A rigid hammer pivots under the string. Its crown is level at
    // impact and wide enough to excite all the wires in this course.
    const xHit=at(strikeZ);
    const pivotY=y-gauge-.027-arm*Math.sin(throwAngle);
    const pivotZ=strikeZ+arm*Math.cos(throwAngle);
    const hammer=moving(group(p,xHit,pivotY,pivotZ));
    hammer.name='Piano hammer '+(k+21);
    box(p,oak,xHit,(pivotY+1.596)*.5,pivotZ,.014,pivotY-1.59,.037);
    rod(hammer,brass,[-.012,0,0],[.012,0,0],.006);
    rod(hammer,oak,[0,0,0],[0,0,-arm],.005);
    const head=group(hammer,0,0,-arm);
    head.rotation.x=-throwAngle;
    box(head,walnut,0,-.003,0,.016,.024,.018);
    box(head,felt,0,.01,0,.022,.011,.026);
    const crown=box(head,wool,0,.02,0,.024,.014,.026);
    const target=p.localToWorld(vec(xHit,y,strikeZ)).toArray();
    courses.push({wires,pad,hammer,crown,y,gauge,target,excitation:(.712-strikeZ)/len});
  }
  for(const path of bridges)bend(p,gold,path,.012,52);
  for(let j=0;j<22;j++){
    const x=(j-10.5)*.14;
    drum(p,bronze,x,1.736,.849,.023,.012);
    drum(p,gold,x,1.745,.849,.018,.012);
    box(p,bronze,x,1.752,.849,.028,.002,.004).rotation.y=j*2.4;
  }
  for(const [x,z,r] of [[-.94,-1.766,.212],[-.31,-1.324,.184],[.57,-.46,.131]]){
    drum(p,walnut,x,1.694,z,r,.014);
    hoop(p,gold,x,1.706,z,r,.019);
  }
  for(const [x,len] of [[-1.49,2.02],[-.69,1.77],[.29,.97],[1.42,.31]]){
    rod(p,gold,[x,1.709,.195],[Math.max(-1.5,x-.44),1.709,.195-len],.024);
  }
  box(p,black,0,1.128,1.334,3.36,.144,.82);
  box(p,brass,0,1.22,1.69,3.3,.038,.045);
  const board=surface(0x0b090a,.04,.961,8);
  box(p,board,0,1.505,1.166,3.31,.267,.186);
  const normal=vec(0,0,1).applyQuaternion(p.quaternion);
  const point=p.localToWorld(vec(0,1.505,1.259));
  rig.fallboard={point,normal,plane:new T.Plane().setFromNormalAndCoplanarPoint(normal,point)};
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const x=side*(1.12+j*.079);
      rod(p,j%2?gold:brass,[x-.039,1.625,1.259],[x+.039,1.625,1.259],.013);
    }
    for(const x of [1.121,1.347]){
      box(p,brass,side*x,1.6,1.261,.049,.04,.004);
      ball(p,bronze,side*x,1.599,1.265,.006,.006,.003);
    }
  }
  for(const x of [-1.617,1.617])box(p,black,x,1.32,1.33,.132,.28,.74);
  for(const y of [1.416,1.62])box(p,brass,0,y,1.262,3.18,.009,.011);
  for(let i=-2;i<=2;i++){
    const hinge=group(p,-1.669,1.729,i*.498);
    rod(hinge,brass,[0,0,-.132],[0,0,.132],.034);
    for(const z of [-.08,.08])ball(hinge,gold,0,.029,z,.012);
  }
  const keys=grandAction(p,rig);
  const lid=group(p,-1.68,1.76,0);lid.rotation.z=.48;
  plate(lid,lacquer,1.68,0,0,.049,1.01);
  plate(lid,brass,1.68,-.024,0,.008,.992);
  plate(lid,lacquer,1.68,-.037,0,.007,.979);
  const stay=rod(p,lacquer,[1.38,1.704,-.035],[.952,3.087,-.55],.032,.022);
  for(const end of [-.5,.5]){
    drum(stay,brass,0,end,0,1.24,.026);
    ball(stay,gold,0,end,0,1.19,.018,1.19);
  }
  // Folding desk with a pierced fan, a turned brass lip and hinge pins.
  const rest=group(p,0,1.717,.954);rest.rotation.x=-.28;
  rest.scale.y=.88;
  const fret=new T.Shape();
  fret.moveTo(-.715,0);fret.lineTo(.715,0);fret.lineTo(.715,.352);
  fret.quadraticCurveTo(.707,.424,.566,.435);
  fret.bezierCurveTo(.322,.442,.307,.534,0,.534);
  fret.bezierCurveTo(-.307,.534,-.322,.442,-.566,.435);
  fret.quadraticCurveTo(-.707,.424,-.715,.352);fret.closePath();
  for(const sign of [-1,1])for(let j=0;j<5;j++){
    const left=.114+j*.098,right=left+.068;
    const slot=new T.Path();
    const bottom=.096+j*.004,top=.446-.022*j;
    slot.moveTo(sign*left,bottom);
    slot.lineTo(sign*(left+.036),top-.043);
    slot.quadraticCurveTo(sign*(left+.06),top,sign*(right+.036),top-.053);
    slot.lineTo(sign*right,bottom);
    slot.quadraticCurveTo(sign*(left+.031),bottom-.018,sign*left,bottom);
    fret.holes.push(slot);
  }
  carve(rest,lacquer,0,0,-.025,fret,.043,.008);
  box(rest,lacquer,0,.034,.04,1.49,.05,.147);
  rod(rest,brass,[-.736,.057,.111],[.736,.057,.111],.009);
  for(const s of [-1,1]){
    rod(rest,brass,[s*.454,.008,.014],[s*.64,.008,.014],.021);
    for(const x of [.472,.622])ball(rest,gold,s*x,.012,.036,.009);
    bend(rest,gold,[[0,.202,.034],[s*.067,.225,.034],[s*.069,.308,.034],[s*.087,.366,.034]],.008);
  }
  rod(rest,gold,[-.078,.339,.034],[.078,.339,.034],.006);
  for(let i=-2;i<=2;i++)rod(rest,gold,[i*.018,.221,.034],[i*.021,.339,.034],.0026);
  box(rest,gold,0,.198,.033,.077,.013,.012);
  glow(p,0xff9630,0,1.87,.27,2.7,.23);
  rig.animate.push(t=>{
    keys.reset();
    for(const {wires,pad,hammer,y,gauge} of courses){
      for(const s of wires)s.wave.y=0;
      pad.position.y=y+gauge;hammer.rotation.x=0;
    }
    for(const n of desk.notes){
      const pressure=hold(n,t,.073);
      keys.down(n,t);
      const course=courses[n.pitch-21];
      if(!course)continue;
      const {wires,pad,hammer,y,gauge,excitation}=course,a=t-n.t;
      const travel=.086-.043*n.dyn;
      const lift=smooth(1+a/travel);
      const strike=a<0?lift*lift:hit(n,t,64);
      const catchHeight=.41*pressure*smooth(a/.048);
      hammer.rotation.x=Math.max(hammer.rotation.x,throwAngle*Math.min(1,strike+catchHeight));
      pad.position.y=Math.max(pad.position.y,y+gauge+.048*Math.max(pressure,lift*(a<0?1:0)));
      for(const [j,s] of wires.entries()){
        const power=.0047*n.dyn*hit(n,t,2.37)*pressure;
        if(power>s.wave.y)s.wave.set(1,power,(55+.6*n.pitch+.76*j)*a,excitation);
      }
    }
    keys.apply();
  });
}

// A cross-strung concert instrument. The two banks provide a dedicated
// string for every semitone, even in chromatic runs or overlapping chords.
function harp(rig){
  const desk=rig.desk('Concert harp',[-7.78,2.35,1.42],8.76,.56,.21,'harp');
  const p=group(rig.root,-7.78,0,1.42);p.rotation.y=.49;
  shade(p,0,0,0,3.95,2.5);
  const board=surface(0xd08340,.02,.69,1);
  const red=surface(0xdf1d15,.39,.71),blue=surface(0x193261,.49,.83);
  for(const y of [.096,.218,.33]){
    const foot=drum(p,y===.218?walnut:gold,-.65,y,0,.492,.133,.46);
    foot.scale.x*=2;
  }
  for(let i=-3;i<=3;i++){
    rod(p,brass,[-.61+i*.178,.27,.21],[-.61+i*.178,.16,.545],.021);
    ball(p,gold,-.61+i*.178,.16,.545,.061,.027,.104);
  }
  const station=u=>-1.012+2.129*u;
  const crown=u=>4.25+.239*Math.cos(5.48*u)-.31*Math.sin(pi*u);
  const boardY=u=>.535+u*2.94;
  const neck=Array.from({length:41},(_,i)=>{
    const u=i*.029-.078;
    return [station(u),crown(u),0];
  });
  bend(p,walnut,neck,.148,76);
  for(const sign of [-1,1]){
    for(const y of [-.076,.076])bend(p,gold,neck.map(([x,h])=>[x,h+y,sign*.13]),.015,72);
    bend(p,brass,neck.map(([x,h])=>[x,h,sign*.088]),.078,72);
  }
  // Fluted pillar, crown and tapered sound box.
  const column=group(p,-1.212,0,0);
  lathe(column,gold,0,0,0,[[.227,.34],[.227,.45],[.18,.56],[.192,.64],[.141,.821],
    [.126,3.935],[.143,4.067],[.21,4.168],[.201,4.39],[.229,4.487],[.183,4.59],[.081,4.658],[0,4.658]]);
  for(const y of [.45,.554,.657,.79,4.12,4.23,4.46,4.52])hoop(column,brass,0,y,0,y<1?.189:.213,.021);
  for(let i=0;i<14;i++){
    const a=i*tau/14,s=Math.sin(a),c=Math.cos(a);
    rod(column,gold,[s*.139,.79,c*.139],[s*.123,4.109,c*.123],.012);
    ball(column,gold,s*.199,4.311,c*.199,.026,.107,.026);
  }
  ball(column,gold,0,4.707,0,.077,.11,.077);
  rod(p,oak,[-.665,.342,0],[1.335,4.245,0],.349,.136);
  rod(p,board,[-.993,.429,0],[1.291,3.611,0],.148,.082);
  for(const z of [-.104,.104]){
    rod(p,gold,[-1.05,.454,z],[1.224,3.602,z],.016);
    rod(p,brass,[-.663,.361,z*3.02],[1.29,4.242,z*1.21],.022);
  }
  // The plectra pivot along the same curved rail on opposite sides.
  const pluck=.279;
  for(const side of [-1,1]){
    bend(p,brass,Array.from({length:35},(_,i)=>{
      const u=i/34;
      return [station(u),boardY(u)*(1-pluck)+crown(u)*pluck-.078,.184*side];
    }),.014,58);
  }
  // Two sliding cams sweep across the plectra, one per bank. Interpolate
  // between the actual scheduled plucks, including rubato in a glissando.
  const rakes=[1,-1].map(s=>{
    const cart=moving(group(p));
    box(cart,brass,0,0,.043*s,.173,.058,.054);
    for(const x of [-.066,.066]){
      ring(cart,bronze,x,0,.072*s,.029,.009);
      ball(cart,gold,x,0,.076*s,.018);
    }
    const claw=group(cart,0,0,.061*s);
    rod(claw,silver,[0,0,0],[0,.077,-.045*s],.013);
    ball(claw,ivory,0,.077,-.045*s,.024);
    const light=glow(cart,0xffb352,0,.054,.073*s,.492,0);
    const idle=s===1?.12:.88;
    return (notes,t)=>{
      let past,future;
      for(const n of notes){
        if(white(n.pitch)!==(s===1))continue;
        if(n.t<=t&&(!past||n.t>past.t))past=n;
        if(n.t>t&&(!future||n.t<future.t))future=n;
      }
      const u0=past?(past.pitch-36)/60:idle,u1=future?(future.pitch-36)/60:idle;
      const from=past?t-past.t:1,to=future?future.t-t:1;
      let u;
      if(from+to<.56){
        const a=from/(from+to);
        u=u0+(u1-u0)*(.61*a+.39*smooth(a));
      }else u=idle+(u0-idle)*(1-smooth(from/.28))+(u1-idle)*(1-smooth(to/.28));
      const lift=smooth(Math.min(from,to)/.081);
      cart.position.set(station(u),boardY(u)*(1-pluck)+crown(u)*pluck-.078,.184*s);
      cart.rotation.z=Math.atan((2.94*(1-pluck)-pluck*(1.31*Math.sin(5.48*u)+.31*pi*Math.cos(pi*u)))/2.129);
      claw.rotation.x=s*(lift*.78-.183);
      light.light=.47*(1-lift);
    };
  });
  const strings=new Map();
  for(let pitch=36;pitch<=96;pitch++){
    const u=(pitch-36)/60,x=station(u),base=boardY(u),top=crown(u),s=white(pitch)?1:-1;
    const y=base+(top-base)*pluck,material=pitch%12===0?red:pitch%12===5?blue:pitch<54?copper:silver;
    const cord=wire(p,material,vec(x,base,.12*s),vec(x,top,-.091*s),.0064-u*.0033);
    rod(p,brass,[x,top,-.162],[x,top,.162],.015);
    ball(p,silver,x,top,.167,.018);
    ball(p,brass,x,base,.12*s,.022);
    const arm=moving(group(p,x,y-.078,.184*s));
    ball(arm,gold,0,0,0,.024);
    rod(arm,brass,[0,0,0],[0,.078,-.117*s],.011);
    ball(arm,ivory,0,.078,-.117*s,.014,.024,.019);
    const tip=glow(arm,0xffbb71,0,.078,-.119*s,.47,0);
    strings.set(pitch,{cord,arm,tip});
  }
  rig.animate.push(t=>{
    for(const move of rakes)move(desk.notes,t);
    for(const {cord,arm,tip} of strings.values()){
      cord.wave.y=cord.light=tip.light=0;arm.rotation.z=.38;arm.rotation.x=0;
    }
    for(const n of desk.notes){
      const a=t-n.t,action=strings.get(n.pitch);
      if(!action||a<-.077||a>n.dur+.68)continue;
      const {cord,arm,tip}=action;
      const pull=smooth(1+a/.077),release=smooth(a/.041),back=smooth((a-.051)/.129);
      const power=.32+.68*n.dyn;
      cord.wave.set(1,.031*power*(a<0?pull:hit(n,t,4.4)),a<0?-1:a*(46+n.pitch*.52),pluck);
      arm.rotation.z=.38-(.38+.41*power)*pull-.49*release+(.87+.41*power)*back;
      arm.rotation.x=(white(n.pitch)?1:-1)*.54*release*(1-back);
      cord.light=-.33*energy(n,t);tip.light=.43*hit(n,t,8);
    }
  });
}
export function hall(rig){
  architecture(rig);organ(rig);harp(rig);piano(rig);
  strings(rig);winds(rig);brassSection(rig);percussion(rig);
}
