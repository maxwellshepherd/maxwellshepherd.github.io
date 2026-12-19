import * as T from '../vendor/three.module.min.js';

// Silk screen artwork in the panel's local coordinates. Draw the markings
// once, then let mipmapping handle the fine text and calibrated scales.
export function panelPrint(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=512;
  const c=canvas.getContext('2d');
  c.translate(1024,256);c.scale(2048/2.361,512/.601);
  c.fillStyle=c.strokeStyle='white';
  c.textAlign='center';c.textBaseline='middle';
  const text=(label,x,z,size=.023)=>{
    c.save();
    c.translate(x,z);c.scale(size/32,size/32);
    c.font='bold 32px Arial, sans-serif';
    c.fillText(label,0,0);c.restore();
  };
  for(const s of [-1,1]){
    const names=s<0?['TUNE','SHAPE','SUB','ATTACK','DECAY','LEVEL']:
      ['CUTOFF','RES','DRIVE','GLIDE','MIX','OUT'];
    for(let j=0;j<3;j++)for(let k=0;k<2;k++){
      const x=s*(.673+.169*j),z=k*.252-.12;
      for(let i=-6;i<=6;i++){
        c.save();c.translate(x,z);c.rotate(i*.383);
        c.fillRect(-.0017,-.082,.0034,i%3?.009:.015);c.restore();
      }
      text(names[j+k*3],x,z+.091);
    }
  }
  text('B A S S     /     S P E C T R U M',.061,-.238,.027);
  for(let j=0;j<8;j++){
    const x=-.373+.124*j;
    for(let k=-5;k<=5;k++){
      const w=k%5?.009:.018;
      c.fillRect(x-.027-w,.031*k,w,.002);
      c.fillRect(x+.027,.031*k,w,.002);
    }
    text(String(j+1).padStart(2,'0'),x,.219);
  }
  for(const x of [-.515,.589])c.fillRect(x,-.224,.002,.471);
  const t=new T.CanvasTexture(canvas);
  t.anisotropy=8;
  return t;
}
