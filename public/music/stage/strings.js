import * as T from '../vendor/three.module.min.js';
import {gold,brass,bronze,black,silver,ivory,walnut,oak,surface} from './materials.js';
import {vec,part,pi,group,moving,box,drum,ball,rod,lathe,bend,carve,between,wire} from './rig.js';
import {hold,hit,smooth,strength,clamp01} from './motion.js';
import {stoppedString} from './fingering.js';

const ebony=surface(0x171212,.04,.74,1),maple=surface(0xe6ad68,.04,.4,1);
const neckwood=surface(0xa86a36,.03,.62,1.2),edging=surface(0x8c481f,.03,.82,1.2);
// Fittings are chosen by the player, so they rarely match along a row.
const boxwood=surface(0xa8672c,.04,.72,1),rosewood=surface(0x54261a,.04,.74,1);
const inlay=surface(0x301514,.02,.38), hair=surface(0xffedc5,.06,.39);
const varnish=[0x94501f,0x6e4316,0xb98147,0x7d451b,0x9c4522,0x543412,0xb0773a].map(c=>surface(c,.025,.86,4));
// The scroll is cut from the same maple and varnished with the body. The
// front reads lighter because its spruce shows through.
const heads=[0x80441a,0x60390f,0x966431,0x6f3b17,0x833b1d,0x4b2d0f,0x8f5e2b].map(c=>surface(c,.03,.8,1.2));

// Every section was fitted out by a different workshop.
const steel=surface(0x24252b,.6,.66,3),nickel=surface(0xb9b6ac,.93,.8);
const rigs={
  'Violins':{rail:brass,joint:gold,limb:brass,thick:1},
  'Violas':{rail:nickel,joint:silver,limb:nickel,thick:.94},
  'Cellos':{rail:steel,joint:brass,limb:walnut,thick:1.35},
  'Double basses':{rail:bronze,joint:steel,limb:steel,thick:1.25}
};
const sticks=[0x6f2a0c,0x3c1509,0x8f4a1e].map(c=>surface(c,.04,.71,1.4));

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
  return .017+.04*height*height*crown*crown;
}
function archedPlate(edge,front){
  const outline=new T.Shape(edge);
  if(front)outline.holes.push(soundHole(1),soundHole(-1));
  const plane=new T.ShapeGeometry(outline,10);
  const pos=Array.from(plane.attributes.position.array);
  const index=[],distant=[],half=new Map();
  const distance=(a,b)=>(pos[a*3]-pos[b*3])**2+(pos[a*3+1]-pos[b*3+1])**2;
  function split(a,b,c,coarse=true){
    const ab=distance(a,b),bc=distance(b,c),ca=distance(c,a);
    const longest=Math.max(ab,bc,ca);
    // Save the same triangulation one refinement level earlier for
    // distant views. The outline, sound holes and normals stay intact.
    if(coarse&&longest<.078**2){
      distant.push(a,b,c);
      coarse=false;
    }
    if(longest<.025**2){index.push(a,b,c);return;}
    if(bc>ab&&bc>=ca)[a,b,c]=[b,c,a];
    else if(ca>ab)[a,b,c]=[c,a,b];
    const key=Math.min(a,b)*1000000+Math.max(a,b);
    let m=half.get(key);
    if(m===undefined){
      m=pos.length/3;
      half.set(key,m);
      pos.push((pos[a*3]+pos[b*3])/2,(pos[a*3+1]+pos[b*3+1])/2,0);
    }
    split(a,m,c,coarse);split(m,b,c,coarse);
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
  geo.distantIndex=new T.Uint16BufferAttribute(distant,1);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  return geo;
}
// Every maker draws the outline differently. One number widens the lower
// bout and narrows the upper, the other pinches or opens the waist.
function bodyGeometry(bass,[bout,waist,turns,size]){
  const edge=bouts(bass).map(p=>p.setX(p.x*(1+bout*.066*Math.cos(3.6*p.y-.4)-waist*.056*Math.exp(-(((p.y-.64)/.15)**2))))),n=edge.length;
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
  return {plate:archedPlate(edge,true),back:archedPlate(edge,false),lip,ribs,trim,roll:border(.993,.005),head:volute(turns,size)};
}
// The front plate sits here. Its crown meets the feet of the bridge.
const deck=.107;
const bridgeY=.573, nutY=1.785, scaleLength=nutY-bridgeY;
// How wide the neck is for the body it belongs to. A violin has a board of
// 42 mm on a body of 356. That of a cello is slimmer still in proportion.
const ribs={'Violins':.119,'Violas':.145,'Cellos':.195,'Double basses':.226};
const slim={'Violins':.8,'Violas':.74,'Cellos':.6,'Double basses':.58};
// The arch flattens with the width, which keeps every bow angle the same.
function path(lane,u,k){
  const offset=lane-1.5;
  return vec(offset*(.043-.018*u)*k,bridgeY+scaleLength*u,
    .249-.082*u-offset*offset*(.0078-.0042*u)*k);
}
// The ebony board narrows and curves toward the nut. A stopped
// string rests one wire radius above this surface.
const boardHeight=(v,a,k)=>.216-.053*v-a*a*(.028-.014*v)*k;
function deflection(lane,u,k){
  if(u>=1)return 0;
  const target=path(lane,u,k),v=(target.y-.822)/.961;
  const a=target.x/(.097-v*.045)/k;
  return Math.max(0,target.z-boardHeight(v,a,k)-stringRadius(lane,k));
}

// A player's hand closes round the neck, so it is a shallow half round. It is
// a few millimetres deeper than a real one, which keeps the pale wood in
// sight beside the black board when seen from the front. It swells into the heel at the body and
// again where the peg box begins.
function neckGeometry(label){
  const k=slim[label],depth=.074*k,foot=deck-ribs[label];
  return patch(16,40,(u,s)=>{
    const y=1.235+.56*s,v=(y-.822)/.961,under=.204-.028*k-(.053-.014*k)*v;
    const heel=smooth(1-(y-1.262)/.09),chin=smooth((y-1.735)/.055);
    const d=depth+(under-depth-foot)*heel+Math.max(0,under-depth-.044)*chin;
    const w=(.097-v*.045)*k*.995,c=Math.cos(pi*u);
    return [w*Math.sign(c)*Math.abs(c)**.62,y,under-d*Math.sin(pi*u)];
  });
}
function bridge(g){
  const h=new T.Shape();
  // Two splayed feet, slim ankles, wide hips and a deep cut at each waist,
  // with a pierced heart in the middle.
  h.moveTo(-.09,.156);h.quadraticCurveTo(-.074,.166,-.076,.177);
  h.quadraticCurveTo(-.09,.182,-.088,.193);h.quadraticCurveTo(-.062,.19,-.058,.2);
  h.quadraticCurveTo(-.06,.21,-.087,.208);h.lineTo(-.083,.224);
  h.quadraticCurveTo(0,.269,.083,.224);
  h.lineTo(.087,.208);h.quadraticCurveTo(.06,.21,.058,.2);
  h.quadraticCurveTo(.062,.19,.088,.193);h.quadraticCurveTo(.09,.182,.076,.177);
  h.quadraticCurveTo(.074,.166,.09,.156);h.lineTo(.044,.156);
  h.quadraticCurveTo(.05,.176,.028,.181);h.quadraticCurveTo(0,.187,-.028,.181);
  h.quadraticCurveTo(-.05,.176,-.044,.156);h.closePath();
  const heart=new T.Path();
  heart.moveTo(0,.198);heart.quadraticCurveTo(-.03,.214,-.018,.225);heart.quadraticCurveTo(-.006,.231,0,.219);
  heart.quadraticCurveTo(.006,.231,.018,.225);heart.quadraticCurveTo(.03,.214,0,.198);
  h.holes.push(heart);
  const b=carve(g,maple,0,bridgeY+.009,0,h,.015,.002);
  b.rotation.x=pi*.5;b.scale.x*=.88;
  for(const x of [-.0625,.0625])box(g,maple,x,bridgeY,.156,.048,.023,.014);
}

// The volute is one solid carving. Each turn narrows towards the eye
// while its walls step outwards, with two flutes cut along the back.
function volute(count=2.3,size=1){
  const turns=count*2*pi,section=[];
  // Cross-section, across and outwards as shares of the width and radius:
  // two shallow flutes either side of a low spine, then a narrow chamfer,
  // hollowed cheeks and the flat inner wall.
  for(let i=0;i<=28;i++){
    const x=-.93+1.86*i/28;
    section.push([x,1-.045*Math.sin(pi*Math.min(1,Math.abs(x)/.93))**2]);
  }
  section.push([.985,.975],[1,.93],[.97,.84],[.95,.73],[.96,.62],[.9,.52],[0,.5],[-.9,.52],[-.96,.62],[-.95,.73],[-.97,.84],[-1,.93],[-.985,.975],[-.93,1]);
  return patch(section.length-1,96,(u,v,i)=>{
    const a=.5+v*turns,r=.093*size*Math.exp(-.225/count*v*turns);
    const w=.036+.04*Math.min(1,v*1.25)**1.2;
    const x=w*section[i][0],q=r*section[i][1];
    return [x,.317-q*Math.cos(a),-.036-q*Math.sin(a)];
  });
}
function scroll(g,bass,geo,headwood,fitting,k){
  const peg=group(g,0,nutY,.106);peg.scale.x=.28+.62*k;
  part(peg,geo,headwood,0,0,0);
  rod(peg,headwood,[-.079,.317,-.036],[.079,.317,-.036],.017);
  // An open box between two tapered cheeks holds the ends of the strings.
  const cheek=new T.Shape(),floor=new T.Shape();
  cheek.moveTo(.026,-.012);cheek.quadraticCurveTo(.012,.12,-.03,.246);
  cheek.lineTo(-.1,.262);cheek.quadraticCurveTo(-.088,.11,-.064,-.012);cheek.closePath();
  floor.moveTo(-.046,-.012);floor.quadraticCurveTo(-.07,.11,-.082,.262);
  floor.lineTo(-.1,.262);floor.quadraticCurveTo(-.088,.11,-.064,-.012);floor.closePath();
  // The cheeks close in towards the scroll, as the neck does.
  for(const s of [-1,1]){
    const side=group(peg,s*.0465,0,0);side.rotation.z=s*.062;
    carve(side,headwood,.0095,0,0,cheek,.019,.004).rotation.y=-pi/2;
  }
  carve(peg,headwood,.036,0,0,floor,.072,.002).rotation.y=-pi/2;
  // The box closes in solid wood where the neck of the scroll begins.
  const throat=new T.Shape();
  throat.moveTo(-.034,.236);throat.quadraticCurveTo(-.026,.262,-.024,.29);
  throat.lineTo(-.088,.29);throat.lineTo(-.092,.236);throat.closePath();
  carve(peg,headwood,.03,0,0,throat,.06,.004).rotation.y=-pi/2;
  for(let i=0;i<4;i++){
    const side=i%2?-1:1,y=.045+i*.056,z=-.024-i*.012;
    rod(peg,bass?gold:ebony,[-side*.083,y,z],[side*.117,y,z],.013);
    ball(peg,bass?ebony:fitting,side*.143,y,z,.035,.04,.017).rotation.x=i%2?.76:-.36;
    ball(peg,bass?gold:maple,side*.18,y,z,.005,.009,.009);
    for(const x of [.071,.104]){
      rod(peg,bass?gold:ebony,[side*x,y,z],[side*(x+.008),y,z],bass?.029:.018);
    }
    const a=path(i,1,k);
    rod(g,silver,a.toArray(),[(i-1.5)*.016*k,nutY+y,.121+z],.0023);
  }
}

// A chin rest is a dished kidney of hardwood. Its inner side is hollowed to
// pass the tailpiece, and the far rim stands higher than the near one.
const chinCup=new T.LatheGeometry([[0,-.008],[.5,-.0078],[.8,-.006],[.95,.002],[1,.014],[.985,.024],[.94,.027],
  [.86,.021],[.6,.009],[.3,.004],[0,.003]].map(p=>new T.Vector2(...p)),64);
{
  const at=chinCup.attributes.position;
  for(let i=0;i<at.count;i++){
    const x=at.getX(i),z=at.getZ(i),r=Math.hypot(x,z),a=Math.atan2(z,x);
    const near=k=>Math.atan2(Math.sin(a-k),Math.cos(a-k));
    const out=1-.3*Math.exp(-((near(-.55)/.5)**2))+.07*Math.exp(-((near(2.4)/.7)**2));
    at.setXYZ(i,x*out,at.getY(i)+.016*r*r*Math.cos(a-2.6),z*out);
  }
  chinCup.computeVertexNormals();
}
// Not everyone plays with a chin rest.
const rested=(label,index)=>label[0]==='V'&&(index+label.length)%4!==1;
function buildBody(g,shape,label,index){
  const bass=label==='Double basses',cello=label==='Cellos',k=slim[label];
  const rib=ribs[label];
  const fitting=[ebony,boxwood,ebony,rosewood][(index*3+label.length)%4];
  const coat=(index+(bass?3:cello?1:0))%varnish.length,finish=varnish[coat],headwood=heads[coat];
  part(g,shape.ribs,{...finish,grain:4.2},0,0,deck-rib*.5,1,1,rib);
  part(g,shape.plate,finish,0,0,deck).name='Soundboard';
  part(g,shape.back,finish,0,0,deck-rib,1,1,-1);
  part(g,shape.back,black,0,.029,deck-.022,.955,.955,1);
  for(const side of [1,-1]){
    const z=side===1?deck:deck-rib;
    part(g,shape.lip,finish,0,0,z,1,1,side);
    part(g,shape.roll,edging,0,0,z,1,1,side);
  }
  for(const trim of shape.trim)part(g,trim,inlay,0,0,deck);

  const top=patch(12,9,(u,v)=>{
    const a=(u-.5)*2;
    return [a*(.097-v*.045)*k,.822+.961*v,boardHeight(v,a,k)];
  });
  part(g,top,ebony,0,0,0);
  for(const side of [-1,1]){
    const rail=patch(1,8,(u,v)=>[side*(.097-v*.045)*k,.822+.961*v,.216-.028*k-(.053-.014*k)*v-.013*u]);
    part(g,rail,ebony,0,0,0);
  }
  part(g,shape.neck,neckwood,0,0,0).name='Neck';
  box(g,ebony,0,nutY,.147,.112*k,.017,.037);
  scroll(g,bass,shape.head,headwood,fitting,k);bridge(g);
  const h=new T.Shape();
  h.moveTo(-.044,.054);h.quadraticCurveTo(-.035,.216,-.085,.345);
  h.quadraticCurveTo(0,.371,.085,.345);h.quadraticCurveTo(.035,.216,.044,.054);h.closePath();
  const tail=carve(g,fitting,0,0,.127,h,.021,.008);
  tail.rotation.x=.1;
  // The tail gut runs over a saddle at the edge and down to the end button.
  box(g,ebony,0,.004,deck+.017,.085,.016,.014);
  bend(g,ebony,[[0,.075,.14],[0,.02,.138],[0,-.006,.131],[0,-.014,.1],[0,-.016,.04]],.006,24);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.037;
    ball(g,silver,x,.316,.188,.009);
    rod(g,silver,[x,.317,.187],path(i,0,k).toArray(),.0029);
  }
  if(rested(label,index)){
    const rest=group(g,-.187,.119,.15);
    rest.rotation.z=.53;
    const cup=part(rest,chinCup,fitting,0,0,0);
    cup.rotation.x=pi/2;cup.scale.set(.162,1.25,.084);
    for(const x of [-.041,.041]){
      rod(rest,silver,[x,-.078,-.009],[x,-.113,-.179],.008);
    }
  }
  if(!bass&&!cello)drum(g,fitting,0,-.022,.04,.018,.051);
  else{
    drum(g,silver,0,-.057,0,.012,.121);
    drum(g,ebony,0,-.016,0,.035,.075);
  }
}

// The body rests on two padded prongs and leans on a spine behind its back.
// A padded fork keeps the neck from swinging. All of it stays behind the
// strings, out of the way of the bow arm and the fingers.
const tube=surface(0x1d1d20,.55,.5,3),foam=surface(0x131315,0,.09,3.2);
function cradle(g,label,metal,index){
  const k=slim[label],rib=ribs[label];
  const back=deck-rib-.057,z=back-.03,r=.0135,fork=1.44,palm=.136-.085*k;
  bend(g,tube,[[0,-.052,-.004],[0,-.06,z*.55],[0,-.03,z],[0,.12,z],[0,.7,z],[0,1.2,z+.01],[0,1.33,.5*z],[0,fork-.03,palm]],r,48);
  for(const y of [.36,.95]){drum(g,black,0,y,z,.021,.05);}
  // A pad on the spine takes the crown of the back.
  box(g,foam,0,.63,z+.018,.07,.15,.02);
  for(const s of [-1,1]){
    // The arm sweeps up from the head of the post in the same metal, so the
    // eye can follow the weight from the body down to the floor.
    bend(g,metal,[[0,-.066,.02],[s*.09,-.068,.035],[s*.19,-.052,.05],[s*.25,-.022,.056],[s*.262,.012,.056]],r*1.05,30,r*.8);
    ball(g,metal,s*.262,.004,.056,.019);
    // The hook on the chin rest's side stops short, tucked in under the cup.
    const top=s<0&&rested(label,index)?.104:.164;
    bend(g,tube,[[s*.262,.02,z+.05],[s*.262,.021,.06],[s*.262,.026,top-.022],[s*.262,top<.12?.03:.058,top]],r*.82,24);
    rod(g,foam,[s*.262,.0205,z+.05],[s*.262,.0215,Math.min(.128,top)],.0215);
    if(top>.12)ball(g,foam,s*.262,.062,.166,.02,.024,.02);
    else ball(g,foam,s*.262,.0215,top,.0215,.0215,.012);
    bend(g,tube,[[0,fork-.03,palm],[s*.03,fork-.02,palm+.006],[s*(.02+.068*k),fork,palm+.035],[s*(.022+.068*k),fork+.004,.14]],r*.8,16);
    rod(g,foam,[s*(.02+.068*k),fork,palm+.04],[s*(.022+.068*k),fork+.004,.146],.0145);
  }
  ball(g,black,0,fork-.03,palm-.002,.02);
  // One cast clamp holds both arms, with a wing screw at the front.
  drum(g,metal,0,-.066,.012,.034,.05);
  rod(g,silver,[0,-.066,.04],[0,-.066,.066],.0075);
  box(g,silver,0,-.066,.07,.036,.013,.006);
}

export const bowTravel=.34,bowLean=.09,bowRest=.24;
function bow(g,index){
  const slide=moving(group(g));
  slide.name='Bow';
  const stick=sticks[index%3];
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
// Repairs brought parts from other workshops, so finishes mix in a section.
const fitted=(type,index)=>{
  const own=rigs[type],other=[own,rigs['Violas'],rigs['Double basses'],own,rigs['Violins']][(index*2+type.length)%5];
  return {...own,rail:other.rail,joint:other.joint,limb:own.limb===walnut?walnut:other.limb};
};
// Blackened steel, so that it disappears against the ebony board.
const smoked=surface(0x1c1a1b,.72,.56),blued=surface(0x2b2a2e,.8,.66);
function carriage(g,type,index){
  const side=group(g),metal=smoked,joint=blued;
  const railZ=y=>.222-.034*(y-.805);
  const k=slim[type],railX=-.044-.097*k;
  const rail=rod(side,metal,[railX,.805,railZ(.805)],[railX,1.771,railZ(1.771)],.009);
  rail.name='Finger rail';
  for(const y of [.837,1.753]){
    const v=(y-.822)/.961;
    const x=(-.097+v*.045)*k;
    bend(side,metal,[[x,y,.174-.039*v],[x-.021,y,.178-.031*v],[railX,y,railZ(y)]],.006);
    drum(side,joint,railX,y,railZ(y),.014,.024);
    // A felt-lined clamp grips the edge of the neck with two slotted screws.
    box(side,black,x-.002,y,.166-.039*v,.012,.062,.04);
    box(side,metal,x-.009,y,.166-.039*v,.007,.058,.036);
    for(const s of [-1,1]){
      const screw=rod(side,joint,[x-.012,y+s*.02,.166-.039*v],[x-.018,y+s*.02,.166-.039*v],.0075);
      box(side,black,x-.0184,y+s*.02,.166-.039*v,.001,.0022,.012).rotation.x=s*.7;
    }
  }
  ball(side,joint,railX,.805,railZ(.805),.012);
  ball(side,joint,railX,1.771,railZ(1.771),.012);
  const fingers=[];
  for(let i=0;i<4;i++){
    const pivot=moving(group(g));
    pivot.name='Finger carriage';
    ball(pivot,joint,0,0,0,.016);
    // A split sleeve slides on the rail and locks with a thumbscrew.
    drum(pivot,metal,0,0,0,.0135,.036);
    for(const s of [-1,1])drum(pivot,joint,0,s*.016,0,.0155,.005);
    rod(pivot,metal,[0,0,0],[-.028,0,0],.0045);
    rod(pivot,joint,[-.025,0,0],[-.031,0,0],.0095);
    const arm=moving(rod(g,metal,[0,0,0],[0,0,.1],.006));
    const knuckle=moving(ball(g,joint,0,0,0,.0105));
    const tip=moving(ball(g,ebony,0,0,0,.018*k,.017,.014));tip.name='Fingertip';
    const link=moving(rod(g,joint,[0,0,0],[0,0,.1],.0055));
    const pin=moving(rod(g,joint,[0,0,0],[0,0,.1],.0045));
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
      const target=path(lane,u,k);
      pivot.position.set(railX,target.y,railZ(target.y));
      // An idle finger waits folded beside the neck. It reaches out over its
      // string first and only then comes down.
      const reach=smooth(force/.55),down=smooth((force-.3)/.7);
      tip.position.copy(target);tip.position.z+=.068-(.052+deflection(lane,u,k))*down;
      const folded=railX+.04;
      tip.position.x=folded+(target.x-folded)*reach;
      knuckle.position.set(railX+.034,target.y,Math.max(.225,tip.position.z+.048));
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

// Violin and viola strings are less than half as thick as those of a cello,
// and each string is thinner than the one below it.
const stringRadius=(lane,k)=>(.0038-.0007*lane)*(k>.7?.38:.85);
export function fiddle(g,label,shape,index,metal=steel){
  // At rest every player holds the bow a little differently.
  const lean=Math.sin(index*2.4+label.length),reach=Math.sin(index*4.1+label.length*.7);
  buildBody(g,shape,label,index);cradle(g,label,metal,index);
  const k=slim[label];
  const strings=Array.from({length:4},(_,lane)=>
    wire(g,lane===0?maple:silver,path(lane,0,k),path(lane,1,k),stringRadius(lane,k)));
  const slide=bow(g,index),{limb,joint:pivotMetal,thick}=fitted(label,index),fingers=carriage(g,label,index),sweep=bowing(index);
  slide.scale.x=label==='Double basses'?.6:label==='Cellos'?.72:.87;
  // A jointed arm carries the frog. Its shoulder is clamped to the peg
  // below the body, and the elbow stays tucked behind it, clear of the next player.
  const shoulder=vec(-.31,-.035,-.035),reachArm=.54,frog=vec(),elbow=vec(),out=vec(),line=vec();
  rod(g,limb===walnut?steel:limb,[0,-.028,-.01],shoulder.toArray(),.016);
  // The driving gears run in a cast housing, closed by a ring of screws.
  drum(g,steel,...shoulder.toArray(),.041,.05);
  for(const s of [-1,1]){
    drum(g,pivotMetal,shoulder.x,shoulder.y+s*.027,shoulder.z,.034,.006);
    for(let k=0;k<6;k++)ball(g,silver,shoulder.x+.026*Math.sin(k*pi/3),shoulder.y+s*.031,shoulder.z+.026*Math.cos(k*pi/3),.0042);
  }
  const upper=moving(rod(g,limb,[0,0,0],[0,0,.1],.0135*thick)),fore=moving(rod(g,limb,[0,0,0],[0,0,.1],.0105*thick));
  const joint=moving(ball(g,pivotMetal,0,0,0,.026)),grip=moving(ball(g,pivotMetal,0,0,0,.021));
  const carry=()=>{
    slide.updateMatrix();
    frog.set(-.8,-.004,.082).applyMatrix4(slide.matrix);
    line.subVectors(frog,shoulder);
    const span=Math.min(2*reachArm-.002,line.length());
    line.normalize();
    out.set(.1,-.35,-1);out.addScaledVector(line,-out.dot(line)).normalize();
    elbow.lerpVectors(shoulder,frog,.5).addScaledVector(out,Math.sqrt(reachArm**2-span*span/4));
    joint.position.copy(elbow);grip.position.copy(frog);
    between(upper,shoulder,elbow);between(fore,elbow,frog);
  };
  const pick=moving(group(g));
  ball(pick,ivory,0,0,0,.013,.022,.024);
  const pickLink=moving(rod(g,gold,[0,0,0],[0,0,.1],.008));
  const base=vec(.174,.803,.154);
  ball(g,brass,...base.toArray(),.027);
  const rest={lane:(index*3+label.length)%4,finger:0,shift:0,steps:0,length:1};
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
      string.press=deflection(lane,length,k)*push/string.scale.y;
      const amplitude=active?(pizz?tug*hit(note,t,4.6):.007*force*press):0;
      const slow=note?59+(note.pitch-36)*.92:0;
      if(prepare&&lane===next.lane)string.wave.set(next.length,.028*upcoming.dyn*approach,-1,.38);
      else string.wave.set(length,amplitude,a*slow,pizz?.38:contact/length);
    }
    // Rotate the hair into the tangent plane of the arched bridge before
    // translating along that plane. The frog and tip stay on the same line.
    const pt=path(lane,contact,k);
    const length=f.length*(1-blend)+next.length*blend;
    pt.z-=deflection(lane,length,k)*contact/length;
    const slope=-2*(lane-1.5)*(.0078-.0042*contact)/(.043-.018*contact);
    const angle=Math.atan(slope);
    const {offset:move,hop}=sweep(note,upcoming,t,approach);
    const pressure=(pizz?0:press)*(1-approach)+(prepare?0:approach);
    const lift=(pizz?press*(1-approach):0)+(prepare?approach:0);
    const idle=(1-press)*(1-approach);
    slide.rotation.y=-angle;
    slide.rotation.z=bowLean*lean*idle;
    const along=Math.max(-bowTravel,Math.min(bowTravel,move+bowRest*reach*idle));
    slide.position.set(pt.x+along*Math.cos(angle),pt.y,
      pt.z+move*Math.sin(angle)+.003+.072*(1-pressure)+.097*lift
      +hop*pressure);
    carry();
    pick.position.set(.128,.8,.188);
    if(pizz){
      const point=path(f.lane,f.length*.38,k);
      point.x+=tug+(.115-tug)*smooth(a/.063)-.012;
      point.z+=.012+.041*smooth(a/.078)-deflection(f.lane,f.length,k)*.38;
      pick.position.lerp(point,1-smooth((a-.07)/.16));
    }
    if(prepare){
      const point=path(next.lane,next.length*.38,k);
      point.x+=.028*upcoming.dyn*approach-.012;
      point.z+=.012-deflection(next.lane,next.length,k)*.38*approach;
      pick.position.lerp(point,smooth(approach*2));
    }
    between(pickLink,base,pick.position);
  };
}
export function plates(label){
  // Lower bout, waist, turns of the scroll and its size, for each maker.
  const makers={
    'Violins':[[-.35,.2,2.3,1],[.9,-.8,2.6,.93],[.1,1,2.05,1.05],[.5,-1,2.45,.97],[1.15,.5,2.2,1.03]],
    'Violas':[[1.1,.6,2.45,.96],[-.3,-.6,2.1,1.04],[.3,.1,2.7,1],[.7,.9,2.35,.98]],
    'Cellos':[[-.8,.9,2.2,1.05],[1,0,2.5,.95],[.2,-1,2.35,1]],
    'Double basses':[[-1,0,2.2,1],[1,.5,2.5,.95]]
  }[label];
  const neck=neckGeometry(label);
  return makers.map(maker=>({...bodyGeometry(label==='Double basses',maker),neck}));
}
