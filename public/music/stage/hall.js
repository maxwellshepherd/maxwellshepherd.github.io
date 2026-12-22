import {keytops} from './keytops.js';
import * as T from '../vendor/three.module.min.js';
import {surface,gold,brass,silver,bronze,dark,black,ivory,oak,walnut,copper,amber,cream} from './materials.js';
import {pi,tau,clamp,vec,wire,part,group,moving,box,drum,ball,ring,hoop,rod,lathe,carve,bend,glow,shade,beam,cable} from './rig.js';
import {hold,hit,energy,smooth} from './motion.js';
import {strings,winds,brassSection,percussion} from './orchestra.js';

const velvet=surface(0x14384a,.13,.32,3),floor=surface(0xa8743f,.04,.7,2);
const wine=surface(0x660e14,.12,.54,3);
// Walnut for swept shapes that run sideways, with the grain along them.
const swept=surface(0x57301f,.05,.58,1.4);
const stone=surface(0xbdb3a2,0,.36,3.45),shaft=surface(0xaea391,0,.38,3.45);
const plush=surface(0x5c1a20,.01,.14,5),carpet=surface(0x2b1a1d,0,.06,5);

// The front rows of the house, curved around the apron. The camera sees
// them from above and behind, below the lip of the stage.
function auditorium(root){
  box(root,carpet,0,-2.06,14.2,44,.12,21);
  drum(root,walnut,0,-1.42,-4,12.36,1.3);
  for(const y of [-.86,-1.94])hoop(root,brass,0,y,-4,12.39,.028);
  for(let i=-15;i<=15;i++){
    const a=i*.082,p=group(root,12.35*Math.sin(a),-1.4,-4+12.35*Math.cos(a));
    p.rotation.y=a;
    box(p,brass,0,0,.02,.05,1.0,.03);
  }
  for(let row=0;row<6;row++){
    const r=14.7+row*1.26,n=Math.floor(1.02*r/.74);
    for(let i=-n;i<=n;i++){
      // An aisle on either side of the middle block.
      const at=i*.74/r;
      if(Math.abs(Math.abs(at)-.36)<.045)continue;
      const s=group(root,r*Math.sin(at),-2+row*.045,-4+r*Math.cos(at));
      s.rotation.y=at+pi;
      const back=group(s,0,.72,-.24);back.rotation.x=-.17;
      box(back,plush,0,.12,.035,.57,.74,.1);
      box(back,walnut,0,.1,-.035,.61,.83,.045);
      drum(back,walnut,0,.515,-.01,.045,.61).rotation.z=pi/2;
      // Most seats have tipped up. A few stay down.
      const pad=box(s,plush,0,.47,.07,.55,.12,.45);
      if((i*7+row*5)%11)pad.rotation.x=-1.12;
      for(const x of [-.345,.345]){
        box(s,walnut,x,.62,.02,.065,.05,.43);
        box(s,iron,x,.3,-.05,.04,.6,.09);
      }
    }
  }
}
const iron=surface(0x201d20,.5,.5,3);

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
    for(const s of [-.21,.21]){
      drum(p,brass,x,4.34+s*h,.79,.0735,.018);
      ball(p,gold,x,4.34+s*h,.866,.009);
    }
    drum(p,brass,x,(y+3.43)/2,.79,.048,y-3.43);
    ball(p,gold,x,4.34+h/2+.068,.79,.028,.061,.028);
    ball(p,gold,x,3.428,.79,.067,.061,.067);
  }
  box(p,brass,0,3.42,.547,1.29,.071,.526);
  for(const side of [-1,1]){
    bend(p,brass,[[side*.52,3.43,.71],[side*.502,3.29,.48],[side*.39,3.24,.29]],.03);
  }
  glow(p,0xff993f,0,4.5,.99,3.6,.27);
}

// Old bulbs burn dimmer and a couple are dead. The same sum in materials.js
// sets the bulb and the pool of light below it.
const lampAge=(row,i)=>{
  const k=i+20,h=(k*.7548777+k*k*.3819660+row*.5698403)%1;
  return h<.2?.015:.07+1.49*h*h;
};
function architecture(rig){
  const root=rig.root;
  auditorium(root);
  // Curved apron with a gilded edge, worn timber and inset footlights.
  drum(root,walnut,0,-.44,-4,12.43,.8);
  drum(root,floor,0,-.06,-4,12.44,.12).name='Concert floor';
  for(const r of [12.4,11.33,11.26,10.4])hoop(root,gold,0,.005,-4,r,.021);
  for(let i=-16;i<=16;i++){
    const a=i*.063,x=11.62*Math.sin(a),z=-4+11.62*Math.cos(a);
    drum(root,brass,x,.025,z,.136,.05);
    hoop(root,bronze,x,.049,z,.137,.014);
    hoop(root,gold,x,.067,z,.105,.01);
    ball(root,cream,x,.069,z,.082,.05,.082);
    // One low shield runs along the lip and hides the lamps from the house.
    const lip=group(root,11.83*Math.sin(a),.07,-4+11.83*Math.cos(a));lip.rotation.y=a;
    // Three short lengths to a lamp follow the curve closely.
    for(const s of [-1,0,1]){
      const bit=group(lip,11.83*Math.sin(s*.021),0,11.83*(Math.cos(s*.021)-1));bit.rotation.y=s*.021;
      box(bit,walnut,0,0,0,.2502,.16,.035);
      box(bit,brass,0,.083,0,.2506,.014,.05);
      box(bit,brass,0,-.01,-.021,.2475,.11,.005);
    }
    glow(root,0xff9539,x,.16,z,.8,.42*lampAge(7,i));
  }
  // The shield finishes against a small newel at each end of the row.
  for(const s of [-1,1]){
    const a=s*16.53*.063,post=group(root,11.83*Math.sin(a),0,-4+11.83*Math.cos(a));post.rotation.y=a;
    box(post,walnut,0,.095,0,.085,.19,.085);
    box(post,brass,0,.0125,0,.105,.025,.105);
    box(post,brass,0,.196,0,.1,.014,.1);
    ball(post,brass,0,.225,0,.032);
  }
  // Working stage: power runs between the desks.
  const lead=surface(0x0b0a0b,.02,.42),cloth=surface(0x171618,.01,.16);
  cable(root,lead,cloth,[[-6.2,3.6],[-5.1,4.3],[-2.6,4.1],[-1.7,2.6],[-1.55,.4],[-1.5,-.26]],.013,3);
  cable(root,lead,cloth,[[5.9,4.1],[4.6,4.75],[2.4,4.2],[2.05,2],[2.1,-.26]],.013,3);
  cable(root,lead,cloth,[[.5,3.9],[1.35,3.1],[1.6,1.2],[1.75,-.26]],.011,2);
  // Tape from earlier concerts still marks where things stood. Each pair of
  // strips was torn by hand, and one lies across the other.
  const tapes=[surface(0xb3ae9f,.01,.22),surface(0x768b7f,.01,.25),surface(0xa07a52,.01,.25)];
  for(const [x,z,turn,m,cross] of [[-3.35,3.5,.3,0,1],[3.55,5.75,-.5,0,0],[-1.15,5.35,.1,1,0],[-3.6,5.9,.7,0,0],
    [-.42,6.35,-.41,2,0],[2.05,7.02,1.16,2,0],[-7.05,3.3,.2,1,1],[4.35,3.05,-.2,1,1],[-2.3,1.15,.5,0,0]]){
    const mark=group(root,x,0,z);mark.rotation.y=turn;mark.name='Spike tape';
    box(mark,tapes[m],0,.0015,0,.058,.003,.27+.05*Math.sin(x*9));
    box(mark,tapes[m],.006,.0032,cross?.01:-.115,.25+.04*Math.cos(z*7),.003,.058).rotation.y=.07*Math.sin(x*5);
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
      // The fittings have been unscrewed so often that few still sit straight.
      mount.rotation.set(.05*Math.sin(i*5.1+z),.06*Math.sin(i*3.7+z*2),.5*Math.sin(i*2.3+z));
      ball(mount,black,0,0,0,.084,.084,.028);
      ball(mount,amber,0,0,.027,.052,.052,.031);
      for(const sign of [-1,1])ball(mount,brass,sign*.126,0,.002,.012);
      glow(root,0xff7d27,i*.84+.42,y-.3,z+.08,.6,.36*lampAge(z>-1?0:z>-3?1:2,i));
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
        drum(p,stone,x,7.83,.5,.19,9.32);
        for(const y of [8.2,8.42,11.8])drum(p,gold,x,y,.5,.225,.09);
        // Each has a moulded base, shallow flutes and a leafed capital.
        lathe(p,stone,x,3.17,.5,[[0,0],[.3,0],[.3,.07],[.285,.085],[.292,.11],[.285,.14],[.255,.155],[.238,.18],
          [.246,.205],[.252,.225],[.243,.245],[.215,.26],[.198,.3],[0,.31]]);
        hoop(p,gold,x,3.44,.5,.212,.014);
        for(let k=0;k<11;k++){
          const a=(k-5)*.36,s=Math.sin(a)*.187,c=Math.cos(a)*.187;
          drum(p,k%2?stone:shaft,x+s,5.8,.5+c,.021,4.56);drum(p,k%2?stone:shaft,x+s,10.1,.5+c,.021,3.2);
        }
        lathe(p,stone,x,11.86,.5,[[.19,0],[.205,.03],[.2,.07],[.22,.22],[.275,.4],[.345,.5],[.345,.55],[0,.56]]);
        for(let k=0;k<7;k++){
          const a=(k-3)*.52,leaf=ball(p,gold,x+Math.sin(a)*.236,12.06,.5+Math.cos(a)*.236,.045,.15,.022);
          leaf.rotation.order='YXZ';leaf.rotation.y=a;leaf.rotation.x=.22;
        }
        box(p,stone,x,12.47,.5,.74,.1,.74);
      }
      // Panelling above the lamps: a tall framed field, a blind arch and a
      // frieze of small coffers under the beam.
      for(const s of [-1,1])box(p,walnut,s*1.44,9.9,.33,.11,3.3,.1);
      for(const y of [8.62,11.42])box(p,walnut,0,y,.33,2.99,.12,.1);
      for(const s of [-1,1])box(p,brass,s*1.375,10.02,.35,.02,2.7,.06);
      for(const y of [8.69,11.35])box(p,brass,0,y,.35,2.75,.02,.06);
      for(const [r,w] of [[1.02,.05],[.86,.018]]){
        const face=w>.03?.325:.3;
        const curve=Array.from({length:25},(_,k)=>[r*Math.cos(pi*k/24),9.98+r*Math.sin(pi*k/24),face]);
        bend(p,w>.03?stone:gold,[[r,8.74,face],[r,9.4,face],...curve,[-r,9.4,face],[-r,8.74,face]],w,72);
      }
      for(let k=-4;k<=4;k++){
        box(p,walnut,k*.33,11.86,.33,.27,.5,.09);box(p,velvet,k*.33,11.86,.37,.2,.42,.03);
        ball(p,bronze,k*.33,11.86,.39,.034,.034,.018);
      }
      for(let j=-3;j<=3;j++){
        // Gilt ribs rise off the ledge and end in small finials.
        const top=8.3-Math.abs(j)*.31,m=j%2?gold:brass;
        box(p,m,j*.34,(top+3.17)/2,.33,.055,top-3.17,.095);
        box(p,brass,j*.34,3.23,.34,.11,.12,.13);
        ball(p,m,j*.34,top+.05,.33,.045,.07,.045);
      }
      // Two rails tie them back to the wall.
      for(const [y,w] of [[5.42,2.32],[6.94,2.24]]){
        box(p,walnut,0,y,.39,w,.075,.035);box(p,brass,0,y+.045,.394,w,.012,.045);
        for(let j=-3;j<=3;j++)ball(p,brass,j*.34,y,.41,.016);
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
      drum(p,stone,0,6,0,.42,14);
      for(let j=-3;j<=3;j++){
        const a=j*.45;
        drum(p,j%2?stone:shaft,Math.sin(a)*.4,6,Math.cos(a)*.4,.078,14);
      }
      for(const y of [2.1,2.25,3.38,8.14,8.29,8.55,11.5]){
        drum(p,gold,0,y,0,.54,.103);
        drum(p,bronze,0,y+.12,0,.49,.125);
      }
      // A stepped capital hands the load to the beam above it.
      lathe(p,stone,0,12.05,0,[[0,.95],[.8,.95],[.8,.8],[.72,.77],[.7,.62],[.6,.4],[.53,.2],[.55,.14],[.52,.08],[.5,0]]);
      hoop(p,gold,0,12.19,0,.56,.03);hoop(p,gold,0,12.83,0,.76,.028);
      box(p,stone,0,13.06,0,1.66,.13,1.66);
    }
    for(const i of [0,1,2]){
      const x=side*(9.9-i*2.9);
      beam(root,i===1?0x6cc4ff:0xffb85d,x*.7,5+i*.55,-2.5+i*1.75,5.3,15,-side*.39,.17);
      glow(root,0xffa342,x*.76,7.6,-5,5,.07);
    }
  }
  // The columns carry a beam across the loft and along both walls, with a
  // row of dentils under its cornice.
  const beams=[[0,-8.2,23,0]];
  for(const side of [-1,1])beams.push([side*10.95,-.6,17.6,side*pi/2]);
  for(const [x,z,length,turn] of beams){
    const b=group(root,x,13.12,z);b.rotation.y=-turn;
    box(b,walnut,0,.42,0,length,.84,1.36);
    box(b,walnut,0,1.02,.09,length,.36,1.72);
    for(const [y,z] of [[.08,.69],[.5,.69],[.86,.95],[1.18,.96]])box(b,gold,0,y,z,length,.045,.035);
    for(let i=0;i<length/.46-1;i++)box(b,stone,-length/2+.46*(i+.75),.74,.75,.22,.17,.16);
  }
  // Working gear above the players: a pipe of theatre lamps, each hooked on
  // by hand and aimed at something different, with its lead swagged along.
  const iron=surface(0x15141a,.3,.45,3),lead2=surface(0x0c0b0d,.02,.4);
  const pipeY=11.35,pipeZ=-5.6;
  rod(root,iron,[-9.6,pipeY,pipeZ],[9.6,pipeY,pipeZ],.05);
  for(const x of [-8.7,-3,3,8.7])rod(root,iron,[x,pipeY,pipeZ],[x*1.01,16,pipeZ],.011);
  const along=[-8.3,-6.9,-5.95,-4.1,-2.2,-1.35,.9,2.6,4.2,5.15,7,8.1];
  along.forEach((x,i)=>{
    const g=group(root,x,pipeY,pipeZ),long=i%3===1;
    ring(g,iron,0,0,0,.07,.016).rotation.y=pi/2;
    rod(g,iron,[0,-.05,0],[0,-.2,0],.018);
    const head=group(g,0,-.44,0);
    head.rotation.set(.62+.2*Math.sin(i*2.3),.42*Math.sin(i*4.1+1),0,'YXZ');
    for(const s of [-1,1])rod(g,iron,[s*.2,-.2,0],[s*.2,-.46,0],.012);
    rod(g,iron,[-.2,-.2,0],[.2,-.2,0],.012);
    const body=drum(head,iron,0,0,0,.16,long?.62:.4,.13);body.rotation.x=-pi/2;
    for(const k of [-.09,0,.09])ring(head,iron,0,0,k,.158,.008);
    const front=long?.31:.2;
    ring(head,iron,0,0,front,.172,.02);
    ball(head,surface(i%4===2?0x34302a:0xffd9a0,.05,.93,0,i%4===2?0:1.5),0,0,front-.02,.15,.15,.03);
    for(const [a,b,tilt] of [[0,.2,0],[0,-.2,0],[.2,0,pi/2],[-.2,0,pi/2]]){
      const door=box(head,iron,a,b,front+.11,.25,.006,.22);door.rotation.set(b*1.6,-a*1.6,tilt,'ZYX');
    }
    if(i%4!==2)glow(head,0xffb765,0,0,front+.05,1.5,.42);
    const next=along[i+1];
    if(next!==undefined)bend(root,lead2,[[x,pipeY+.05,pipeZ-.05],[(x+next)/2,pipeY-.12-.09*Math.abs(Math.sin(i*1.7)),pipeZ-.07],[next,pipeY+.05,pipeZ-.05]],.014);
  });
  // Recording microphones hang on thin lines over the front desks.
  for(const [x,y,z,wide] of [[-.35,7.35,-.7,1.05],[-6.1,6.7,-.4,.35],[5.9,6.85,-.6,.35]]){
    const bar=group(root,x,y,z);bar.rotation.y=.05*x;
    rod(bar,iron,[-wide,0,0],[wide,0,0],.017);
    for(const s of [-1,1])rod(bar,iron,[s*wide*.9,0,0],[s*(wide*.9+.6),9,-1.2],.005);
    for(const s of wide>1?[-.95,0,.95]:[-.8,.8]){
      const mic=group(bar,s*wide,-.03,0);mic.rotation.x=.55;mic.rotation.z=s*.35;
      drum(mic,iron,0,-.12,0,.03,.24);drum(mic,silver,0,-.29,0,.034,.1);ball(mic,silver,0,-.34,0,.034,.02,.034);
      ball(bar,iron,s*wide,0,0,.032);
    }
    bend(bar,lead2,[[-wide*.95,.03,0],[-wide*.4,-.07,-.02],[wide*.2,.02,-.02],[wide*.85,.05,-.03],[wide*.9+.2,3,-.42],[wide*.9+.6,9,-1.2]],.01);
  }
  // Concentric brass ribs high over the organ loft.
  for(const r of [7.4,7.58,8.03,8.18,10.8,11.05]){
    ring(root,r===7.58?gold:brass,0,2.9,-8.61,r,.052);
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
  const pipes=[],point=new T.Shape();
  point.moveTo(-.066,0);point.lineTo(.066,0);point.quadraticCurveTo(.056,.13,0,.24);
  point.quadraticCurveTo(-.056,.13,-.066,0);
  const leaf=new T.ExtrudeGeometry(point,{depth:.022,curveSegments:8,bevelThickness:.005,bevelSize:.004,bevelSegments:2});
  // Wrap the plate round the pipe, so only its scored edge stands out.
  const face=leaf.attributes.position;
  for(let i=0;i<face.count;i++)face.setZ(i,Math.sqrt(.115**2-Math.min(.07,Math.abs(face.getX(i)))**2)+.05*face.getZ(i)+.0003);
  leaf.computeVertexNormals();
  for(let i=-36;i<=36;i++){
    const x=i*.244, a=Math.abs(i);
    const h=a<14?6.91-a*.29:a<29?2.96+(a-14)*.266:5.33-(a-29)*.38;
    const z=-7.48+.48*Math.cos(i*.34);
    const p=group(root,x,2.24,z);
    // No rack holds seventy pipes perfectly plumb.
    p.rotation.z=.0035*Math.sin(i*5.3);p.rotation.y=.12*Math.sin(i*8.9);
    // Every pipe was cast, planed and polished on its own.
    const tone=.9+.16*Math.abs(Math.sin(i*12.9)),hue=.96+.06*Math.abs(Math.sin(i*7.7));
    const tin=a<14?[238,178,88]:[206,210,212];
    const hex=tin.reduce((h,c,k)=>h*256+Math.min(255,Math.round(c*tone*(k===2?hue:1))),0);
    // The mouths climb with the pipes. Longer pipes stand on longer feet.
    const foot=.29*(h-2.86);
    const m=surface(hex,a<14?.91:.95,.8+.12*Math.abs(Math.sin(i*4.3)),.25);
    drum(p,m,0,(h+foot)*.5+.43,0,.115,h-foot-.86);
    drum(p,m,0,.48+foot*.5,0,.056,.88+foot,.112);
    // Each toe is capped in harder metal and sits in a bored, turned seat.
    drum(p,m,0,.19,0,.064,.07,.067);
    drum(p,oakVeneer,0,.139,0,.1,.036,.086);
    hoop(p,brass,0,.158,0,.078,.007);
    for(const [y,r,w] of [[h-.18,.119,.03],[.91+foot,.1185,.022]])drum(p,m,0,y,0,r,w);
    // The wall is pressed flat around the mouth and rises to a leaf point
    // above it. Two ears steady the air on either side.
    box(p,black,0,1.09+foot,.104,.122,.046,.03);
    part(p,leaf,m,0,1.113+foot,0,1,.8,1);
    part(p,leaf,m,0,1.067+foot,0,1,.36,1).rotation.z=pi;
    for(const s of [-1,1])box(p,m,s*.068,1.09+foot,.108,.005,.085,.046);
    drum(p,dark,0,h+.002,0,.095,.005);
    const lip=moving(box(p,m,0,1.055+foot,.106,.118,.018,.026));
    const aura=moving(glow(p,0xffaf38,0,1.37+foot,.16,1.6,0));
    pipes.push({lip,aura,level:0,height:h,foot});
  }
  // The feet stand in a wind chest. Racks hold the pipes upright, one
  // low and level, one that climbs with the tops.
  box(root,veneered,0,2.29,-7.5,18.3,.15,1.42);
  // A paler upper board carries the bored seats.
  const plank=new T.BoxGeometry(6.138,.014,1.3);
  for(const x of [-6.15,0,6.15])part(root,plank,oakVeneer,x,2.361,-7.5);
  for(const y of [2.225,2.355])box(root,brass,0,y,-6.785,18.3,.018,.02);
  for(const [from,to] of [[-36,-15],[-13,13],[15,36]])for(const share of [0,.76]){
    const path=[];
    for(let i=from;i<=to;i++){
      const p=pipes[i+36];
      path.push([i*.244,2.24+(share?share*p.height+.32:.62),-7.48+.48*Math.cos(i*.34)+(share?.142:.13)]);
    }
    bend(root,swept,path,share?.034:.042,180);
    // Each rack ends in a turned cap. The low one stands on short pillars,
    // the high one is strapped to its outermost pipes.
    for(const k of share?[0,path.length-1]:[0,path.length>>1,path.length-1]){
      const [x,y,z]=path[k];
      if(k===0||k===path.length-1){
        const out=k?1:-1;
        drum(root,brass,x+out*.012,y,z,.05,.05).rotation.z=pi/2;
        ball(root,brass,x+out*.045,y,z,.036);
      }
      if(share)hoop(root,brass,x,y,z-.142,.124,.009);
      else{
        drum(root,walnut,x,(2.365+y)/2,z,.026,y-2.365);
        drum(root,brass,x,2.38,z,.05,.03);
      }
    }
    if(share)for(let k=1;k<path.length;k+=3)ball(root,brass,path[k][0],path[k][1],path[k][2]+.036,.014);
  }
  for(const side of [-1,1]){
    for(const i of [0,1,2]){
      const x=side*(2.78+i*2.78);
      ball(root,cream,x,2.64,-6.29,.093);
      drum(root,brass,x,2.38,-6.29,.021,.35);
      drum(root,brass,x,2.557,-6.29,.066,.03,.038);
      drum(root,bronze,x,2.226,-6.29,.105,.032,.09);
      glow(root,0xff9f3e,x,2.68,-6.23,1.7,.26);
      beam(root,0xff963b,x,5.21,-6.6,2.44,5.16,pi,.2);
    }
  }
  box(root,veneered,0,2.7,-5.9,4.3,.97,.99);
  for(let i=0;i<3;i++){
    box(root,black,0,3.063+i*.15,-5.34-i*.195,3.084,.072,.31);
    box(root,brass,0,3.069+i*.15,-5.18-i*.195,3.084,.016,.014);
    box(root,wine,0,3.164+i*.15,-5.46-i*.195,3.053,.038,.034);
  }
  box(root,oakVeneer,0,2.292,-5.182,3.133,.097,.562);
  box(root,veneered,0,3.424,-5.929,4.319,.624,.313);
  for(const h of [3.69,3.739])box(root,brass,0,h,-5.763,4.335,.021,.041);
  for(const side of [-1,1])box(root,veneered,side*1.81,3.13,-5.59,.58,.942,.83);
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
  const {raised}=keytops();
  const pedals=keyboard(root,0,2.39,-5.19,24,55,.148,.43,raised);
  for(const side of [-1,1]){
    const bank=group(root,side*1.82,3.3,-5.272);
    box(bank,oakVeneer,0,0,0,.54,.79,.27);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      rod(bank,black,[i*.148,j*.193,.108],[i*.148,j*.193,.241],.036);
      ring(bank,brass,i*.148,j*.193,.161,.053,.009);
      ball(bank,ivory,i*.148,j*.193,.246,.054,.054,.022);
      ring(bank,bronze,i*.148,j*.193,.264,.028,.002);
    }
  }
  for(let i=0;i<3;i++)manuals.push(keyboard(root,0,3.13+i*.15,-5.34-i*.195,36,96,.085,.23,raised));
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
      p.lip.position.y=1.055+p.foot+p.level*.045;p.lip.light=-p.level;p.aura.light=p.level*1.6;
    }
  });
}

// Cabinet makers lay veneer over every face, so no end grain shows.
const veneered={...walnut,grain:1.05},oakVeneer={...oak,grain:1.05};
const colourOnPress=hex=>hex===black.hex?0x67402a:0xffd18d;
const white=p=>![1,3,6,8,10].includes(p%12);
// Felts pack down unevenly, so no two keys rest at quite the same height.
const settle=p=>Math.sin(p*12.9898)*43758.5453%1;
function keyboard(g,x,y,z,lo,hi,w,len,raised){
  const keys=new Map();
  let count=0;
  for(let p=lo;p<=hi;p++)if(white(p))count++;
  let left=x-count*w/2;
  for(let p=lo;p<=hi;p++){
    const natural=white(p),cx=left+(natural?w*.5:0);
    const key=moving(group(g,cx,y+.012*w*settle(p),z-len/2));
    // Leave a mortise on the back of the natural wherever a sharp
    // descends. Their pivots move independently, even in adjacent chords.
    const material={...(natural?ivory:black)};
    const body=natural?box(key,material,0,0,len*.835,w*.965,w*.9,len*.33)
      :part(key,raised,material,w*.27,w*.285,0,len*2.42,w*20.4,w*20.8);
    if(!natural)body.rotation.y=-pi/2;
    if(natural)left+=w;
    if(natural){
      const l=p>lo&&!white(p-1)?.307:0,r=p<hi&&!white(p+1)?.307:0;
      box(key,material,w*(l-r)/2,0,len*.335,w*(.965-l-r),w*.9,len*.67);
      box(key,material,0,w*.222,len*1.008,w*.971,w*.429,len*.026);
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
  // Keytops are cut from different sheets, and each yellows at its own pace.
  const keytops88=[0xd8cab0,0xcfbf9f,0xddd1bb,0xd3c4a6,0xd9ccb5].map(c=>surface(c,.018,.8)),stick=surface(0xd9bf97,.04,.31,1);
  const sharp=surface(0x0a090c,.05,.62),felt=surface(0x692529,.03,.16,5);
  const w=.059;
  const pivotZ=1.248;
  let left=-26*w;
  for(let pitch=21;pitch<=108;pitch++){
    const natural=white(pitch);
    const g=moving(group(p,left+(natural?w/2:0),1.31+.0024*settle(pitch),pivotZ));
    // Bushings wear, so a key leans or stands proud by a hair.
    g.rotation.y=.0026*settle(pitch*3+1);g.rotation.z=.014*settle(pitch*7+2);
    g.name='Piano key '+pitch;
    let cap;
    if(natural){
      const keytop=keytops88[Math.floor(Math.abs(settle(pitch*5+3))*5)];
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
  box(p,surface(0x43141a,.02,.1,5),0,1.373,1.262,3.078,.01,.011);
  box(p,black,0,1.237,1.434,3.09,.027,.487);
  box(p,black,0,1.249,1.662,3.17,.031,.021);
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

// Extruded shapes come out faceted. Share the normals wherever faces meet at
// a shallow angle, so lacquer mirrors in one sweep and real edges stay crisp.
function polish(geo,crease=.75){
  const at=geo.attributes.position,normal=geo.attributes.normal,meet=new Map();
  const key=i=>[at.getX(i),at.getY(i),at.getZ(i)].map(v=>Math.round(v*1e4)).join();
  for(let i=0;i<at.count;i++){
    const k=key(i);
    if(!meet.has(k))meet.set(k,[]);
    // Large faces count for more, so a flat panel stays flat up to its bevel.
    const j=i-i%3,p=q=>vec(at.getX(q),at.getY(q),at.getZ(q)),o=p(j);
    const area=p(j+1).sub(o).cross(p(j+2).sub(o)).length();
    meet.get(k).push([vec(normal.getX(i),normal.getY(i),normal.getZ(i)),area]);
  }
  for(let i=0;i<at.count;i++){
    const own=vec(normal.getX(i),normal.getY(i),normal.getZ(i)),sum=vec();
    for(const [n,area] of meet.get(key(i)))if(n.dot(own)>crease)sum.addScaledVector(n,area);
    if(sum.lengthSq()<1e-16)sum.copy(own);
    sum.normalize();normal.setXYZ(i,sum.x,sum.y,sum.z);
  }
}
function piano(rig){
  const desk=rig.desk('Grand piano',[0,1.62,3.35],5.8,-.62,.28,'piano piano_low piano_mel');
  // The keys lie 71 cm above the deck, on the scale of their own width.
  const base=group(rig.root,0,0,3.14),rise=.4,p=group(base,0,rise,0);base.rotation.y=-.32;base.name='Piano';
  rig.shells.push({node:p,height:1.3,radius:2.15,flat:true});
  const action=rig.detail(desk,'Piano action',p.localToWorld(vec(-.067,1.772,.451)).toArray(),.683,.491,.82);
  action.inside=true;
  action.aperture=3.3;
  const lacquer=surface(0x0e0b0e,.12,.966,9);
  // Tapered legs, ferrules, forked castors and a three-pedal lyre.
  for(const [x,z] of [[-1.44,1],[1.44,1],[-.79,-1.95]]){
    lathe(base,lacquer,x,0,z,[
      // A stout leg, 15 cm across at the top like that of a concert grand:
      // ankle, long swelling taper, then a neck, two rings and a cap.
      [.096,.19],[.092,.235],[.094,.28],[.113,.31],[.117,.33],[.11,.352],[.1,.375],
      [.109,.5],[.13,.66+rise*.4],[.153,.72+rise*.72],[.164,.77+rise*.9],[.159,.795+rise],[.139,.812+rise],
      [.135,.828+rise],[.15,.84+rise],[.178,.848+rise],[.186,.861+rise],[.178,.875+rise],[.164,.882+rise],
      [.168,.895+rise],[.2,.912+rise],[.206,.926+rise],[.206,.995+rise]]);
    drum(base,brass,x,.209,z,.11,.083,.1);
    for(const y of [.176,.241])hoop(base,gold,x,y,z,.106,.007);
    hoop(base,gold,x,.886+rise,z,.166,.006);
    const wheel=group(base,x,.073,z);
    wheel.rotation.y=.28+x*.17;
    rod(wheel,bronze,[-.052,0,0],[.052,0,0],.071);
    rod(wheel,silver,[-.08,0,0],[.08,0,0],.018);
    for(const s of [-1,1]){
      box(wheel,brass,s*.061,.049,0,.017,.123,.065);
      ball(wheel,gold,s*.082,0,0,.008,.016,.016);
      ring(wheel,brass,s*.05,0,0,.066,.007).rotation.y=pi/2;
    }
    shade(base,x,0,z,.7,.72);
  }
  for(const s of [-1,1]){
    drum(base,lacquer,.218*s,.647+rise*.5,.86,.038,.696+rise,.061);
    for(const y of [.326,.954+rise])drum(base,gold,.218*s,y,.86,.058,.028);
    rod(base,brass,[.216*s,.31,.845],[.29*s,1.06+rise,.156],.014);
  }
  for(let i=-1;i<=1;i++){
    rod(base,brass,[i*.122,1.056+rise,.78],[i*.12,.18,.9],.012);
    const lever=group(base,i*.12,.168,.87);
    lever.rotation.x=.111;
    box(lever,brass,0,0,.141,.046,.042,.313);
    ball(lever,gold,0,.006,.287,.05,.022,.093);
    box(base,black,i*.12,.18,.971,.078,.072,.015);
  }
  box(base,lacquer,0,.231,.86,.565,.19,.203);
  for(const y of [.144,.309])box(base,brass,0,y,.86,.567,.012,.209);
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
    const a=carve(parent,m,x,y,z,parent===p?rim:body,thick,.012,28);a.rotation.x=-pi/2;
    a.scale.set(s,s,1);return a;
  }
  plate(p,lacquer,0,.98,0,.66,1);
  plate(p,brass,0,1.65,0,.012,.984);
  plate(p,oak,0,1.672,0,.009,.967);
  // The iron frame is cast in one piece and bronzed. Its struts leave
  // four bays, and the spruce soundboard shows through between them.
  const iron=new T.Shape(body.getPoints(28).map(q=>q.clone().multiplyScalar(.962)));
  iron.holes.push(well.clone());
  for(const [l,r,a,b] of [[-1.5,-.74,1.86,1.92],[-.6,-.02,1.62,1.46],[.13,.6,.94,.74],[.74,1.5,.5,.28]]){
    const c=.07,bay=new T.Path();
    bay.moveTo(l+c,-.12);bay.lineTo(r-c,-.12);bay.quadraticCurveTo(r,-.12,r,-.12+c);
    bay.lineTo(r,b-c);bay.quadraticCurveTo(r,b,r-c,b);bay.lineTo(l+c,a);
    bay.quadraticCurveTo(l,a,l,a-c);bay.lineTo(l,-.12+c);bay.quadraticCurveTo(l,-.12,l+c,-.12);
    iron.holes.push(bay);
  }
  carve(p,surface(0x9c7a44,.74,.6),0,1.686,0,iron,.008,.004,12).rotation.x=-pi/2;
  // Black case around it, with the rim standing proud of the frame.
  const wall=new T.Shape(body.getPoints(28));
  wall.holes.push(new T.Path(body.getPoints(28).map(q=>q.clone().multiplyScalar(.964))));
  carve(p,lacquer,0,1.655,0,wall,.044,.008,12).rotation.x=-pi/2;
  // The sides and tail rise well above the strings, which lie sunk in the
  // case. The front stays open for the music desk.
  const outside=body.getPoints(28).slice(1).filter((q,i,all)=>i===0||q.distanceTo(all[i-1])>1e-4);
  if(outside.at(-1).y>-1)outside.push(new T.Vector2(-1.68,-1.11));
  const inside=outside.map(q=>new T.Vector2(q.x*.964,Math.max(-1.11,q.y*(q.y<0?1:.964)))).reverse();
  carve(p,lacquer,0,1.66,0,new T.Shape([...outside,...inside]),.255,.008,12).rotation.x=-pi/2;
  // The folded leaf of the fallboard stands above the hinge, leaning back a
  // little, and rounds over into the shelf that carries the desk.
  const front=new T.Shape();
  front.moveTo(1.02,1.6);front.lineTo(1.249,1.6);front.lineTo(1.249,1.642);front.lineTo(1.243,1.7);
  front.bezierCurveTo(1.238,1.752,1.206,1.779,1.146,1.781);front.lineTo(1.02,1.781);front.closePath();
  const panel=new T.ExtrudeGeometry(front,{depth:3.2,curveSegments:14,bevelThickness:.004,bevelSize:.004,bevelSegments:2});
  polish(panel);
  part(p,panel,lacquer,1.6,0,0).rotation.y=-pi/2;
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
  const peg=surface(0x7b7d84,.88,.72),wound={...copper,grain:-1},plain={...silver,grain:-1},outer={...silver,grain:-2};
  const bridges=[[],[]];
  for(let k=0;k<88;k++){
    const bass=k<25;
    const x=(k-43.5)*.031+(bass?-.137:.137),slope=bass?.198:-.258;
    const len=bass?2.83-.024*k:2.49-1.93*(k-25)/62;
    const wires=[],count=k<11?1:bass?2:3,y=bass?1.853:1.778;
    const gauge=k<11?.0049:bass?.0033:.0013;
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
      const string=wire(p,bass?wound:j===1?plain:outer,foot,hitch,gauge);
      wires.push(string);
      // Pins stand in a zigzag so that the tuning key fits over each one.
      // They lean back against the pull, no two at quite the same height.
      const stir=Math.sin(k*7.3+j*4.1),pinZ=.766+j*.031+(k%2)*.0145,pinX=x+(j-(count-1)*.5)*.013;
      rod(p,bass?wound:plain,foot.toArray(),[pinX,y,pinZ],gauge);
      const pin=group(p,pinX,y+.0025*stir,pinZ);pin.rotation.set(.1+.03*stir,k*.55+j*1.9,.03*Math.sin(k*3.1+j));
      drum(pin,peg,0,-.001,0,.0062,.046);
      box(pin,peg,0,.026,0,.0088,.013,.0088);
      hoop(pin,bass?copper:silver,0,.002,0,.0078,.0027);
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
  box(p,lacquer,0,1.095,1.334,3.36,.21,.82);
  box(p,lacquer,0,1.222,1.69,3.24,.05,.04);
  const board=surface(0x0b090a,.04,.961,8);
  box(p,board,0,1.505,1.166,3.31,.267,.186);
  const normal=vec(0,0,1).applyQuaternion(p.quaternion);
  const point=p.localToWorld(vec(0,1.505,1.259));
  rig.fallboard={point,normal,plane:new T.Plane().setFromNormalAndCoplanarPoint(normal,point)};
  // The fallboard folds on one slim hinge that runs its whole length.
  rod(p,brass,[-1.585,1.632,1.258],[1.585,1.632,1.258],.0075);
  for(const x of [-1.6,1.6])box(p,lacquer,x,1.29,1.33,.1,.22,.74);
  // The sides of the case run on past the keys. Each sweeps down from the
  // height of the rim into a rounded arm.
  const sweep=new T.Shape();
  sweep.moveTo(1,1.012);sweep.lineTo(1,1.905);sweep.lineTo(1.15,1.905);
  sweep.bezierCurveTo(1.32,1.905,1.25,1.5,1.45,1.468);
  sweep.lineTo(1.6,1.458);
  sweep.bezierCurveTo(1.71,1.45,1.765,1.39,1.76,1.28);
  sweep.lineTo(1.752,1.07);sweep.quadraticCurveTo(1.75,1.012,1.69,1.012);sweep.closePath();
  const side=new T.ExtrudeGeometry(sweep,{depth:.062,curveSegments:32,bevelThickness:.007,bevelSize:.007,bevelSegments:3});
  polish(side);
  for(const x of [-1.622,1.684])part(p,side,lacquer,x,0,0).rotation.y=-pi/2;
  box(p,brass,0,1.416,1.262,3.18,.009,.011);
  for(let i=-2;i<=2;i++){
    const hinge=group(p,-1.669,1.945,i*.498);
    rod(hinge,brass,[0,0,-.132],[0,0,.132],.034);
    for(const z of [-.08,.08])ball(hinge,gold,0,.029,z,.012);
  }
  const keys=grandAction(p,rig);
  const lid=group(p,-1.68,1.976,0);lid.rotation.z=.48;
  plate(lid,lacquer,1.68,0,0,.049,1.01);
  plate(lid,brass,1.68,-.024,0,.008,.992);
  plate(lid,lacquer,1.68,-.037,0,.007,.979);
  // Both faces, for the mirror image in lens.js.
  lid.updateWorldMatrix(true,false);
  const turn=new T.Quaternion();lid.getWorldQuaternion(turn);
  rig.lid=[[.061,1],[-.049,-1]].map(([y,sign])=>{
    const outline=body.getPoints(6).map(q=>lid.localToWorld(vec(1.68+q.x*1.01,y,-q.y*1.01)));
    const up=vec(0,sign,0).applyQuaternion(turn);
    return {outline,plane:new T.Plane().setFromNormalAndCoplanarPoint(up,outline[0])};
  });
  const stay=rod(p,lacquer,[1.38,1.704,-.035],[.952,3.303,-.55],.032,.022);
  for(const end of [-.5,.5]){
    drum(stay,brass,0,end,0,1.24,.026);
    ball(stay,gold,0,end,0,1.19,.018,1.19);
  }
  // Folding desk with a pierced fan, a turned brass lip and hinge pins.
  const rest=group(p,0,1.8,.98);rest.rotation.x=-.28;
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
  carve(rest,lacquer,0,0,-.008,fret,.02,.007);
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
  glow(p,0xff9630,0,1.87,.27,2.7,.07);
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

// Taper a half-round wooden body behind a flat soundboard. Its length follows
// y, its depth follows x. Both ends are closed.
function soundbox(g,finish,length,width,depth){
  const pos=[],index=[],steps=24,sides=28;
  const at=(j,i)=>{
    const v=j/steps,a=pi*i/sides,s=Math.sin(a),c=Math.cos(a);
    return [depth(v)*Math.pow(s,.93),v*length,width(v)*Math.sign(c)*Math.pow(Math.abs(c),.93)];
  };
  for(let j=0;j<=steps;j++)for(let i=0;i<=sides;i++){
    pos.push(...at(j,i));
    if(i<sides&&j<steps){
      const a=j*(sides+1)+i,b=a+sides+1;
      index.push(a,a+1,b,b,a+1,b+1);
    }
  }
  for(const j of [0,steps]){
    const start=pos.length/3;
    pos.push(depth(j/steps)*.4,j/steps*length,0);
    for(let i=0;i<=sides;i++)pos.push(...at(j,i));
    for(let i=1;i<=sides;i++)index.push(start,...(j?[start+i,start+i+1]:[start+i+1,start+i]));
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return part(g,geo,finish,0,0,0);
}

// A cross-strung concert instrument. The two banks provide a dedicated
// string for every semitone, even in chromatic runs or overlapping chords.
// A flat-sided beam carved along a level path. At every step it can change
// its height, its thickness and how square its edges are.
function plank(g,finish,path,shape,steps=110,sides=44){
  const curve=new T.CatmullRomCurve3(path.map(q=>vec(...q))),pos=[],index=[];
  for(let j=0;j<=steps;j++){
    const v=j/steps,q=curve.getPoint(v),d=curve.getTangent(v),[tall,thick,round]=shape(v);
    for(let i=0;i<sides;i++){
      const a=tau*(i+.5)/sides,s=Math.sin(a),c=Math.cos(a);
      const y=tall*Math.sign(s)*Math.abs(s)**round,z=thick*Math.sign(c)*Math.abs(c)**round;
      pos.push(q.x-d.y*y,q.y+d.x*y,z);
      if(j<steps){
        const k=j*sides+i,l=j*sides+(i+1)%sides;
        index.push(k,k+sides,l,l,k+sides,l+sides);
      }
    }
  }
  for(const j of [0,steps]){
    const q=curve.getPoint(j/steps),start=pos.length/3;
    pos.push(q.x,q.y,0);
    for(let i=0;i<sides;i++)pos.push(...pos.slice((j*sides+i)*3,(j*sides+i)*3+3));
    for(let i=0;i<sides;i++){
      const a=start+1+i,b=start+1+(i+1)%sides;
      index.push(start,...(j?[b,a]:[a,b]));
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(index);geo.computeVertexNormals();
  return part(g,geo,finish,0,0,0);
}
function harp(rig){
  const desk=rig.desk('Concert harp',[-7.78,2.35,1.42],8.76,.56,.21,'harp');
  const p=group(rig.root,-7.78,0,1.42);p.rotation.y=.49;
  shade(p,0,0,0,3.95,2.5);
  const board=surface(0xd08340,.02,.69,1);
  // Only the lowest strings are wire. The rest are gut: pale, matt and dyed
  // red for every C, so they catch far more light than metal would.
  const gut=[0xe4e2de,0xd3cdc0,0xeceae6,0xc9c4ba].map(c=>surface(c,0,.5)),red=surface(0xd8281c,0,.5),blue=surface(0x22386e,0,.5);
  // The pedal box is just long enough to carry the pillar at one end and the
  // body at the other. Mouldings step in and out up its sides.
  const slab=(m,y,tall,grow,bevel)=>{
    const s=new T.Shape(),a=.3+grow,b=.46+grow,l=-1.19,r=-.2+grow,c=.21;
    s.moveTo(l,-a);s.bezierCurveTo(-1.08,-a,-1.16,-b,-.98,-b);s.lineTo(r-c,-b);s.quadraticCurveTo(r,-b,r,-b+c);
    s.lineTo(r,b-c);s.quadraticCurveTo(r,b,r-c,b);s.lineTo(-.98,b);s.bezierCurveTo(-1.16,b,-1.08,a,l,a);
    s.absarc(l,0,a,pi/2,pi*1.5,false);s.closePath();
    const geo=new T.ExtrudeGeometry(s,{depth:tall-2*bevel,curveSegments:20,bevelThickness:bevel,bevelSize:bevel,bevelSegments:4});
    polish(geo);
    part(p,geo,m,0,y+bevel,0).rotation.x=-pi/2;
  };
  slab(walnut,.07,.075,.03,.018);slab(gold,.14,.022,.012,.009);
  slab(walnut,.155,.27,-.012,.008);
  slab(gold,.417,.02,.01,.009);slab(walnut,.433,.045,.022,.02);slab(walnut,.47,.028,-.02,.012);
  // It stands on four turned feet.
  for(const [x,z] of [[-1.28,.19],[-1.28,-.19],[-.36,.36],[-.36,-.36]]){
    ball(p,gold,x,.045,z,.075,.045,.075);drum(p,brass,x,.075,z,.05,.02);
  }
  // Seven pedals reach out of slots round the back, three left and four right.
  for(let i=0;i<7;i++){
    const right=i>2,j=right?i-3:i,s=right?1:-1;
    const x=-.28-j*.13,z=s*.43;
    box(p,black,x,.27,z+s*.018,.034,.15,.006);
    rod(p,brass,[x,.3,z],[x+.05,.225,z+s*.2],.014);
    const toe=ball(p,gold,x+.055,.226,z+s*.225,.036,.014,.062);toe.rotation.x=s*.2;
  }
  const station=u=>-1.012+2.129*u;
  // The neck falls from the pillar, lifts at the treble end and then turns
  // down into the shoulder. Every string is shorter than the one before.
  const crown=u=>4.07+.33*Math.cos(4.87*u)-.25*u**4;
  const boardY=u=>.535+u*2.94;
  const neck=Array.from({length:37},(_,i)=>{
    const u=i*.0299-.078;
    return [station(u),crown(u),0];
  });
  for(const a of [0,.52,1.05,1.57])neck.push([1.253+.185*Math.sin(a),3.715+.185*Math.cos(a),0]);
  neck.push([1.402,3.667,0],[1.34,3.581,0]);
  // Rails keep an even distance from the middle of the neck in every bend.
  const beside=(y,z)=>neck.map(([x,h],i)=>{
    const a=neck[Math.max(0,i-1)],b=neck[Math.min(neck.length-1,i+1)];
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    return [x-y*(b[1]-a[1])/l,h+y*(b[0]-a[0])/l,z];
  });
  // It is a tall, thin beam, laminated to stand the pull of the strings.
  const beam=group(p,0,0,0);beam.scale.z=.6;
  // It deepens towards the treble, then spreads into the shoulder until it
  // is as broad as the body it meets.
  const girth=v=>{
    const s=smooth((v-.84)/.15);
    return [.118+.022*smooth((v-.3)/.4)-.018*s,.072+.095*s,.34+.3*s];
  };
  plank(p,swept,neck,girth);
  // A gently domed brass plate on each side carries the pins and discs. It
  // follows the curl round the shoulder, as far as the collar on the body.
  plank(p,brass,neck,v=>{
    const [tall,thick]=girth(v);
    return [tall*.6,thick+.016,.42];
  });
  for(const sign of [-1,1])for(const share of [-.56,.56]){
    const edge=neck.map((_,i)=>{
      const [tall,thick,round]=girth(i/(neck.length-1));
      const z=thick*(1-Math.abs(share)**(2/round))**(round/2);
      return beside(share*tall,sign*(z+.003))[i];
    });
    bend(p,gold,edge,.0125,120);
  }
  // Fluted pillar, crown and tapered sound box.
  const column=group(p,-1.212,0,0);column.scale.set(.84,1,.84);
  // Only the ribs keep bright gold. Hands and polish never reach between.
  lathe(column,surface(0xa8742f,.9,.74),0,0,0,[[.227,.34],[.227,.45],[.18,.56],[.192,.64],[.141,.821],
    [.126,3.935],[.143,4.067],[.21,4.168],[.201,4.39],[.229,4.487],[.183,4.59],[.081,4.658],[0,4.658]]);
  for(const y of [.45,.554,.657,.79,4.12,4.23,4.46,4.52])hoop(column,brass,0,y,0,y<1?.189:.213,.021);
  for(let i=0;i<14;i++){
    const a=i*tau/14,s=Math.sin(a),c=Math.cos(a);
    rod(column,gold,[s*.139,.79,c*.139],[s*.123,4.109,c*.123],.012);
    ball(column,gold,s*.199,4.311,c*.199,.026,.107,.026);
  }
  ball(column,gold,0,4.707,0,.077,.11,.077);
  // Carved leaves climb from the foot, and a string of beads rings the cap.
  for(let i=0;i<14;i++){
    const a=(i+.5)*tau/14,long=i%2?.15:.1;
    const leaf=group(column,.146*Math.sin(a),.79+long,.146*Math.cos(a));leaf.rotation.order='YXZ';leaf.rotation.y=a;leaf.rotation.x=-.03;
    ball(leaf,gold,0,0,0,.027,long,.011);ball(leaf,brass,0,0,.009,.0045,long*.86,.006);
    const tip=ball(leaf,gold,0,long*.93,.014,.017,.021,.014);tip.rotation.x=.7;
  }
  for(let i=0;i<36;i++){const a=i*tau/36;ball(column,gold,.2085*Math.sin(a),4.175,.2085*Math.cos(a),.0125);}
  // The soundboard lies exactly under the string ends, with the body behind it.
  const low=-.024,high=1.074,length=(high-low)*Math.hypot(2.129,2.94);
  const body=group(p,station(low),boardY(low),0);
  body.rotation.z=-Math.atan2(2.129,2.94);
  // It flares towards the foot, where the longest strings need the most air.
  const width=v=>.165+.165*(1-v)+.085*Math.max(0,1-v)**3,depth=v=>.235+.2*(1-v)+.09*Math.max(0,1-v)**3;
  soundbox(body,surface(0x6b3a1e,.03,.8,1.2),length,width,depth);
  // The shell is glued up from bent staves, with a dark line let into
  // each joint and one of brass on either side of the back.
  const seam=surface(0x1d0e08,.03,.7);
  for(const [a,m] of [[.3,seam],[.62,seam],[.94,gold],[1.26,seam]])for(const q of [a,pi-a]){
    const s=Math.sin(q)**.93,c=Math.sign(Math.cos(q))*Math.abs(Math.cos(q))**.93;
    const at=v=>[depth(v)*s,v*length,width(v)*c];
    bend(body,m,Array.from({length:13},(_,i)=>at(.065+.855*i/12)),.0045,24);
  }
  // Gilded collars close the ends, with a thin inlaid band beside each.
  for(const [v,tall,proud] of [[.05,.018,.005],[.925,.018,.005],[.95,.095,.011]])
    soundbox(group(body,0,v*length,0),v>.9?gold:brass,tall,()=>width(v)+proud,()=>depth(v)+proud);
  const panel=new T.Shape();
  const edge=Array.from({length:17},(_,i)=>[width(i/16),i/16*length]);
  panel.moveTo(-width(0),0);for(const [x,y] of edge)panel.lineTo(x,y);
  for(const [x,y] of edge.toReversed())panel.lineTo(-x,y);panel.closePath();
  carve(body,board,.034,0,0,panel,.026,.008).rotation.y=-pi*.5;
  for(const s of [-1,1]){
    rod(body,gold,[-.003,.13,.12*s],[-.003,length,.12*s],.013);
    bend(body,brass,edge.map(([x,y])=>[.012,Math.max(.1,y),(x+.006)*s]),.019,40);
  }
  // Oval openings down the back of the body.
  for(const v of [.24,.4,.56,.72]){
    const port=group(body,depth(v)-.002,v*length,0);port.rotation.z=.362/length;
    ball(port,gold,0,0,0,.011,.158-.06*v,.089-.035*v);
    ball(port,black,.004,0,0,.011,.141-.06*v,.073-.035*v);
  }
  // The plectra pivot along the same curved rail on opposite sides.
  // It hugs the soundboard, clear of the open span of the strings.
  const height=u=>.11+.2*(1-u),share=u=>height(u)/(crown(u)-boardY(u));
  const rail=u=>boardY(u)+height(u)-.078;
  // Each bank of strings leans in towards the neck, and the rail follows it.
  const out=u=>.237-.182*share(u);
  for(const side of [-1,1]){
    bend(p,brass,Array.from({length:35},(_,i)=>[station(i/34),rail(i/34),out(i/34)*side]),.011,58);
    // Short posts carry it on the soundboard.
    for(const u of [0,.2,.4,.6,.8,1]){
      const x=station(u),y=rail(u),drop=(y-boardY(u))*.587+.012;
      rod(p,brass,[x,y,out(u)*side],[x+.81*drop,y-.587*drop,out(u)*side],.009);
    }
    for(const u of [0,1])ball(p,gold,station(u),rail(u),out(u)*side,.019);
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
      cart.position.set(station(u),rail(u),out(u)*s);
      cart.rotation.z=Math.atan((rail(u+.01)-rail(u-.01))/(.02*2.129));
      claw.rotation.x=s*(lift*.78-.183);
      light.light=.47*(1-lift);
    };
  });
  const pin=surface(0x77736c,.9,.72);
  const strings=new Map(),plectrum=surface(0x4a2c1a,.03,.5);
  for(let pitch=36;pitch<=96;pitch++){
    const u=(pitch-36)/60,x=station(u),base=boardY(u),top=crown(u),s=white(pitch)?1:-1;
    const pluck=share(u),y=base+height(u),material=pitch%12===0?red:pitch%12===5?blue:pitch<47?(pitch%2?copper:silver):gut[(pitch*7)%4];
    const cord=wire(p,material,vec(x,base,.12*s),vec(x,top,-.062*s),.0046-u*.0029);
    rod(beam,brass,[x,top,-.162],[x,top,.162],.015);
    // Square tuning pins above, and below them the forked discs that
    // shorten each string when its pedal goes down.
    rod(beam,pin,[x,top+.03,.15],[x,top+.03,.215],.0075);
    rod(beam,pin,[x,top+.03,-.15],[x,top+.03,-.205],.0075);
    rod(beam,gold,[x,top-.034,.146],[x,top-.034,.168],.0145);
    const twist=pitch*2.4;
    for(const q of [-1,1])ball(beam,silver,x+q*.0085*Math.cos(twist),top-.034+q*.0085*Math.sin(twist),.175,.0036,.0036,.013);
    ball(p,brass,x,base,.12*s,.022);
    const arm=moving(group(p,x,y-.078,out(u)*s));
    ball(arm,brass,0,0,0,.017);
    rod(arm,brass,[0,0,0],[0,.078,-.117*s],.008);
    // Leather tips, dark from handling.
    ball(arm,plectrum,0,.078,-.117*s,.01,.021,.016);
    const tip=glow(arm,0xffbb71,0,.078,-.119*s,.47,0);
    strings.set(pitch,{cord,arm,tip,pluck});
  }
  rig.animate.push(t=>{
    for(const move of rakes)move(desk.notes,t);
    for(const {cord,arm,tip} of strings.values()){
      cord.wave.y=cord.light=tip.light=0;arm.rotation.z=.38;arm.rotation.x=0;
    }
    for(const n of desk.notes){
      const a=t-n.t,action=strings.get(n.pitch);
      if(!action||a<-.077||a>n.dur+.68)continue;
      const {cord,arm,tip,pluck}=action;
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
