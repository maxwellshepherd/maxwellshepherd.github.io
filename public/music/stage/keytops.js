import * as T from '../vendor/three.module.min.js';

// One set of notched moulds per keyboard, shared by every octave. Moulded
// plastic keys have thicker tops with rounder edges than ivory ones.
export function keytops(plastic=false){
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
      beds.set(id,[mould(cut(.026,.419),.042,.0013),plastic
        ?mould(cut(.0262,.427).map(([x,y])=>[x-Math.sign(x)*.0023,y+(y<-.4?.0023:y===0?-.0023:.0023)]),.0085,.0042)
        :mould(cut(.0262,.427),.0064,.00185)]);
    }
    return beds.get(id);
  }
  // Ebony sharps have a sloped front and polished crown.
  const raised=mould([[0,-.004],[.262,-.004],[.262,.008],[.246,.046],
    [.241,.0525],[.233,.055],[.005,.055],[0,.053]],.026,.0034);
  // The sides lean in, so the crown is narrower than the foot.
  const at=raised.attributes.position;
  for(let i=0;i<at.count;i++){
    const lean=1-.24*Math.max(0,Math.min(1,at.getY(i)/.055));
    at.setZ(i,.013+(at.getZ(i)-.013)*lean);
  }
  raised.computeVertexNormals();
  return {profile,raised,beds};
}
