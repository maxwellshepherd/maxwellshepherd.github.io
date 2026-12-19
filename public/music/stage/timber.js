import * as T from '../vendor/three.module.min.js';

// A single cut through a log. Independently displaced growth rings,
// dark latewood, open pores and figured maple share a mip chain.
// Retain the bytes for the next stage when the player changes modes.
let cut;
function mill(size){
  const data=new Uint8ClampedArray(size*size*4);
  let seed=2791;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const values=Float32Array.from({length:512*512},()=>random()-.5);
  function noise(u,v,s,t){
    const x=u*s,y=v*t,i=Math.floor(x),j=Math.floor(y);
    let a=x-i,b=y-j;
    a*=a*(3-2*a);b*=b*(3-2*b);
    const l=i&(s-1),r=(i+1)&(s-1),lo=(j&(t-1))*512,hi=((j+1)&(t-1))*512;
    return (values[lo+l]*(1-a)+values[lo+r]*a)*(1-b)
      +(values[hi+l]*(1-a)+values[hi+r]*a)*b;
  }
  const tau=Math.PI*2;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,u=x/size,v=y/size;
    const wave=noise(u,v,4,2),ripple=noise(u,v,16,4);
    const cross=u+.051*wave+.009*ripple+.002*noise(u,v,64,8);
    const growth=noise(cross,v,32,2);
    const rings=cross*35+growth*.78+noise(cross,v,128,8)*.076;
    const late=Math.sin(tau*rings);
    const band=Math.max(0,late-.48);
    const vein=noise(cross,v,512,32),fibre=noise(cross,v,256,8);
    const pore=Math.max(0,noise(cross,v,512,128)-.264)*Math.max(0,.5-fibre);
    const figure=v*16+.84*noise(u,v,4,8)+.23*noise(u,v,16,16);
    const curls=Math.sin(tau*figure);
    const fleck=random()-.5;
    data[i]=137+67*growth+42*ripple+17*late-206*band*band+95*vein+78*fibre-367*pore+22*fleck;
    data[i+1]=128+95*curls+57*noise(u,v,8,64)+29*fleck;
    data[i+2]=132+157*fibre+64*vein-490*pore+38*fleck;
    data[i+3]=128+79*ripple+61*growth+78*vein+28*late;
  }
  return new Uint8Array(data.buffer);
}

export function timber(){
  const size=1024;
  cut??=mill(size);
  const texture=new T.DataTexture(cut,size,size);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;
  texture.anisotropy=8;
  texture.needsUpdate=true;
  return texture;
}
