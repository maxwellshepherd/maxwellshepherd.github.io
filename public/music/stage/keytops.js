import * as T from '../vendor/three.module.min.js';

// One set of notched moulds per keyboard, shared by every octave.
export function keytops(){
  const beds=new Map();
  function mould(path,h,b){
    const s=new T.Shape();
    s.moveTo(...path[0]);
    for(const pt of path.slice(1))s.lineTo(...pt);
    s.closePath();
    return new T.ExtrudeGeometry(s,{depth:h,bevelThickness:b,bevelSize:b,
      bevelSegments:3,curveSegments:5});
  }
  function profile(l,r){
    const id=l+2*r;
    if(!beds.has(id)){
      const a=l?-.0094:-.0263,b=r?.0094:.0263;
      const cut=(w,len)=>[[a,0],[b,0],[b,-.28],[w,-.28],[w,-len],[-w,-len],[-w,-.28],[a,-.28]];
      beds.set(id,[mould(cut(.026,.419),.042,.0013),mould(cut(.0262,.427),.0064,.00185)]);
    }
    return beds.get(id);
  }
  // Ebony sharps have a sloped front and polished crown.
  const raised=mould([[0,-.004],[.261,-.004],[.261,.022],[.253,.052],
    [.249,.055],[.005,.055],[0,.053]],.026,.0028);
  return {profile,raised,beds};
}
