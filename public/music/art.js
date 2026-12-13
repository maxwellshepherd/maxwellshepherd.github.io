// Ink, paper grain and a valley carved from a handful of fixed profiles.
// Paint the engraving once at the displayed resolution. Only the points
// of light on the upper staff change as the orchestra plays.
const tau = Math.PI * 2;
const clamp = x => Math.max(0, Math.min(1,x));
const smooth = t => t*t*(3-2*t);
const mix = (a,b,t) => a + (b-a)*t;
const stops = (g,pairs) => {
  for (const [p,c] of pairs) g.addColorStop(p,c);
  return g;
};
function randomSource(seed) {
  let s=seed;
  return ()=> (s = (Math.imul(1664525,s) + 1013904223) >>> 0) / 4294967296;
}

function noiseSource(random) {
  const r=Array.from({length:4096},()=>random()*2-1);
  const n = v=>{
    const i=Math.floor(v);
    return mix(r[i&4095],r[(i+1)&4095],smooth(v-i));
  };
  return (x,passes=6,gain=.52)=>{
    let t=0, a=1;
    for(let k=0;k<passes;k++) {t+=n(x)*a; x=2.05*x+28.4; a*=gain;}
    return t*.65;
  };
}

function ridge(profile,x) {
  for(let i=1;i<profile.length;i++){
    const [u,v]=profile[i];
    if (u<x)continue;
    const [a,b]=profile[i-1];
    return mix(b,v,clamp((x-a)/(u-a)));
  }
  return profile.at(-1)[1];
}

// From far to near. The screen-space horizon runs behind the disc.
const relief=[
  [[0,.39],[.29,.4],[.42,.53],[.5,.39],[.544,.47],[.59,.409],[.62,.48],[.64,.46],[.68,.514],[.714,.49],[.739,.472],[.78,.4],[.8,.465],[.85,.345],[.89,.37],[.972,.227],[1,.32]],
  [[0,.2],[.12,.45],[.3,.32],[.44,.449],[.491,.513],[.529,.452],[.57,.52],[.614,.56],[.666,.51],[.72,.58],[.79,.463],[.83,.41],[.863,.293],[.90,.39],[.935,.34],[.96,.411],[1,.348]],
  [[0,.32],[.22,.5],[.34,.44],[.387,.38],[.421,.445],[.462,.391],[.492,.445],[.528,.49],[.555,.493],[.572,.55],[.618,.56],[.672,.65],[.75,.56],[.78,.524],[.84,.555],[.88,.41],[.932,.453],[.979,.388],[1,.406]],
  [[0,.46],[.28,.48],[.402,.49],[.501,.56],[.584,.604],[.624,.665],[.70,.62],[.747,.574],[.798,.483],[.842,.527],[.859,.503],[.88,.436],[.921,.416],[.97,.275],[1,.36]],
  [[0,.52],[.22,.585],[.39,.47],[.432,.49],[.485,.56],[.52,.546],[.544,.57],[.59,.64],[.632,.687],[.699,.722],[.756,.646],[.817,.61],[.904,.499],[1,.475]],
  [[0,.5],[.2,.49],[.375,.558],[.447,.567],[.504,.63],[.55,.66],[.63,.735],[.724,.73],[.782,.661],[.846,.62],[.872,.583],[.947,.528],[1,.44]],
  [[0,.55],[.23,.52],[.34,.578],[.451,.642],[.568,.769],[.633,.796],[.749,.775],[.858,.666],[.905,.623],[.95,.565],[1,.52]],
  [[0,.52],[.207,.581],[.32,.62],[.415,.699],[.49,.72],[.55,.756],[.638,.84],[.756,.8],[.84,.77],[.917,.665],[1,.602]]
];
const ink=['#b3836a','#936d63','#67575a','#494952','#323c4a','#202f40','#142334','#0c1725'];
const dusk=['#8a7373','#775d61','#524e5e','#384052','#2b3546','#1b2a3d','#112131','#0a1320'];

const neonInk=['#c96197','#9c4484','#673c86','#403370','#292962','#1d214c','#151733','#0c1127'];
const neonDusk=['#814e99','#64478a','#4f4283','#3d327a','#2f2962','#1e204f','#101d39','#0d1425'];
function engraving(canvas,synth) {
  const w=canvas.clientWidth, h=canvas.clientHeight;
  const dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(5500000/(w*h)));
  const width=Math.round(w*dpr), height=Math.round(h*dpr);
  if(!width || !height) return;
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d',{alpha:false});
  c.scale(dpr,dpr);
  const rand=randomSource(426);
  const noise=noiseSource(rand);
  const small=w<640;
  const mid=w<890;
  const cx=w*.5+Math.min(w*(small?.246:mid?.232:.207),277);
  const cy=h*(small?.297:mid?.385:.416);
  const radius=Math.min(w*(small?.11:.083),h*(small?.114:.151),94)*(synth?1.12:1);
  const dia=Math.min(Math.max(h*1.3,w*.42),h*1.9);
  const span=Math.min(Math.max(w,small?h*1.85:h*2.1),h*4.4);
  const y0=small?cy-.414*h:0;
  const fill=g=>{c.fillStyle=g;c.fillRect(0,0,w,h);};
  const disc=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,tau);c.fill();};
  fill(stops(c.createLinearGradient(0,0,0,h),synth?
    [[0,'#0e142d'],[.28,'#332d69'],[.5,'#904887'],[.76,'#17243c'],[1,'#0a1017']]:
    [[0,'#0b1728'],[.25,'#1e3449'],[.49,'#53606a'],[.8,'#162333'],[1,'#0a1017']]));
  c.save();
  c.translate(cx,cy+h*.11);c.scale(1,.66);
  c.fillStyle=stops(c.createRadialGradient(0,0,0,0,0,dia),
    synth?[[0,'#ff9f86'],[.17,'#fb5e91'],[.34,'#ac428c'],[.6,'#372269ab'],[1,'#1c244000']]:
    [[0,'#ffce8d'],[.175,'#de9f69'],[.38,'#a07565'],[.67,'#40506789'],[1,'#1d354900']]);
  c.fillRect(-dia,-dia,dia*2,dia*2);c.restore();
  // Horizontally drifting, hairline streaks become dense at the horizon.
  for(let i=0;i<1550;i++){
    const u=rand(),y=cy+h*(.24-Math.pow(rand(),1.25)*.515);
    const x=cx+(u-.5)*span;
    const a=h*(.023+rand()**3*.51);
    c.fillStyle=(synth?(i%3?'#ffc5d3':'#0a194d'):(i%3?'#ffd8a2':'#442d3e'))+(4+Math.floor(rand()*11)).toString(16).padStart(2,'0');
    c.fillRect(x,y+noise(x/42+y*4)*7,a,.3+rand()*1.1);
  }
  const veil=stops(c.createLinearGradient(0,0,w,0),[[0,'#0a1421ee'],[.19,'#0b1622e3'],[.36,'#0b1726bf'],[.58,'#1220332b'],[.695,'#14233400'],[1,'#0a192455']]);
  fill(veil);
  const star=(x,y,s,opacity)=>{
    c.save();c.translate(x,y);c.fillStyle='#fff0cd';c.globalAlpha=opacity;
    if(s>1){
      c.beginPath();c.moveTo(0,-s*2.3);c.quadraticCurveTo(0,0,s*1.7,0);c.quadraticCurveTo(0,0,0,s*2.3);
      c.quadraticCurveTo(0,0,-s*1.7,0);c.quadraticCurveTo(0,0,0,-s*2.3);c.fill();
    } else disc(0,0,s);
    c.restore();
  };
  for(let i=0;i<Math.min(w*.28,560);i++){
    const x=rand()*w,y=rand()*h*.6;
    star(x,y,.27+rand()**4*.73,(.17+rand()*.65)*clamp(1.6-y/cy));
  }
  c.lineWidth=.75;
  // The rings are also the tracks for the live pinpoints.
  for(const [k,a] of [[1.2,.45],[1.75,.38],[1.8,.16],[2.53,.26],[3.55,.22],[5.1,.12]]){
    const r=radius*k;
    c.strokeStyle=(synth?'rgba(198,178,255,':'rgba(255,222,172,')+a+')';
    c.beginPath();c.arc(cx,cy,r,0,tau);c.stroke();
    for(let i=0;i<3;i++){
      const t=Math.PI+rand()*Math.PI;
      star(cx+r*Math.cos(t),cy+r*Math.sin(t),i?1.9:.9,i?.8:.6);
    }
  }
  const halo=stops(c.createRadialGradient(cx,cy,radius*.8,cx,cy,radius*2.4),
    synth?[[0,'#ff7485c9'],[.34,'#ff5e8d36'],[1,'#f1779400']]:
    [[0,'#ffe9adba'],[.24,'#ffc57f45'],[1,'#ef987300']]);
  c.fillStyle=halo;disc(cx,cy,radius*2.4);
  c.save();
  c.beginPath();c.arc(cx,cy,radius,0,tau);c.clip();
  c.fillStyle=stops(c.createLinearGradient(0,cy-radius,0,cy+radius),synth?
    [[0,'#fff2b9'],[.36,'#ffba90'],[.69,'#ff779c'],[1,'#ff489a']]:
    [[0,'#fff5cf'],[.45,'#ffe3a1'],[1,'#ffc47b']]);
  if(synth){
    // Increasing gaps leave the glow visible through the setting disc.
    c.fillRect(cx-radius,cy-radius,2*radius,radius*.89);
    for(let j=0;j<10;j++){
      c.fillRect(cx-radius,cy+radius*(-.11+.112*j+.008*j),2*radius,radius*(.11-.008*j));
    }
  }else disc(cx,cy,radius);
  for(let i=0;i<Math.min(7800,radius*radius*1.86);i++){
    const x=(rand()*2-1)*radius,y=(rand()*2-1)*radius;
    c.fillStyle=i%3?'#b675440e':'#fffff132';
    c.fillRect(cx+x,cy+y,rand()*.8+1,.65+rand());
  }
  c.restore();
  function path(arr,step=1,dy=0) {
    c.beginPath();
    for(let i=0;i<arr.length;i+=step)c.lineTo(i/pixel,arr[i]+dy);
  }
  const pixel=dpr>1.25?1.5:1;
  const n=Math.ceil(w*pixel)+1;
  const ridgeLines=[];
  for(let k=0;k<relief.length;k++){
    const crest=new Float32Array(n);
    const level=k/(relief.length-1);
    const offset=rand()*103;
    for(let i=0;i<n;i++) {
      const x=i/pixel;
      const u=.707+(x-cx)/span;
      const detail=noise(x/h*(k<4?12:9)+offset,7,.64);
      const wind=noise(x/h*2.3-offset*7,6,.48);
      const v=ridge(relief[k],u);
      crest[i]=y0*(1-level)+h*(v+detail*(.039-level*.019)+wind*.036);
    }
    ridgeLines.push(crest);
    // Warm in the pass, cold on the shaded slope.
    const grad=c.createLinearGradient(cx-span*.42,0,cx+span*.36,0);
    const far=synth?neonDusk:dusk,near=synth?neonInk:ink;
    grad.addColorStop(0,k<2?'#34465a':far[Math.min(k+1,7)]);
    grad.addColorStop(.41,far[k]);
    grad.addColorStop(.54,near[k]);grad.addColorStop(.71,far[k]);
    grad.addColorStop(1,far[Math.min(k+1,7)]);
    path(crest);c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fillStyle=grad;c.fill();
    c.save();c.clip();
    // Fine directional cuts in the slopes, lit from the centre of the pass.
    if(k<6) {
      c.lineWidth=.65;
      const reach=h*(.082+.02*k);
      for(let i=0;i<n;i+=1+Math.floor(rand()*2)){
        const x=i/pixel,y=crest[i],side=x<cx?1:-1;
        const slope=(crest[Math.min(n-1,i+8)]-crest[Math.max(0,i-8)])*side;
        if(slope<1.8 && rand()>.31) continue;
        const light=slope>0;
        const alpha=(.04+rand()*.17)*(1-level*.66);
        c.strokeStyle=light?'rgba(255,215,168,'+alpha+')':'rgba(6,21,43,'+alpha+')';
        const len=reach*rand()**1.6;
        const drift=side*(.55+noise(x*.014)*1.3);
        c.beginPath(); c.moveTo(x,y-.5);
        for(let j=1;j<=5;j++) c.lineTo(x+drift*len*j*.18+noise(i*.1+j*.2,3)*len*.18,y+len*j*.2);
        c.stroke();
      }
      const mist=stops(c.createLinearGradient(0,cy-h*.09+k*h*.043,0,cy+h*.26+k*h*.037),
        synth?[[0,'#ea80de00'],[.45,'#f580df16'],[1,k<3?'#df69ce94':'#ab5bdf4e']]:
        [[0,'#ffdba900'],[.45,'#fdb98b23'],[1,k<3?'#ffbf8aca':'#dc97686b']]);
      fill(mist);
    }
    c.restore();
    path(crest);c.strokeStyle=synth?(k<3?'#ffaddaad':k<5?'#ee8feb87':'#579aef8a'):k<3?'#ffdfa382':k<5?'#fbc78c4a':'#ccae7f50';
    c.lineWidth=k<4?.72:.62;c.stroke();
  }
  // Engrave the rhythm of the hills in two families of flowing lines.
  function staff(k,count,tint,strength,width) {
    const crest=ridgeLines[k];
    const hill=new Float32Array(n);
    let avg=crest[0];
    for(let i=0;i<n;i++){avg=mix(avg,crest[i],.038/pixel);hill[i]=avg;}
    for(let i=n-1;i>=0;i--){avg=mix(avg,hill[i],.038/pixel);hill[i]=avg;}
    for(let j=0;j<count;j++) {
      const pos=j/(count-1);
      const line=new Float32Array(n);
      for(let i=0;i<n;i++) {
        const x=(i/pixel-cx)/span;
        line[i]=hill[i]+h*(.008+pos*.173+
          Math.sin(x*22+pos*1.65+k)*(.058+.024*Math.sin(x*7+k))+
          Math.sin(x*38-k+pos*2.2)*.015+
          Math.sin(x*12+pos*.8)*.04);
      }
      const alpha=strength*(1-pos*.84)*(j%5===0?1.4:.78);
      path(line,3);
      c.lineWidth=width+(j%5===0?.14:0);
      c.strokeStyle='rgba('+tint+','+alpha+')';c.stroke();
      if(j===0||j===5){
        for(let m=0;m<17;m++){
          const i=Math.floor(rand()*(n-1));
          star(i/pixel,line[i],.7+rand()*.55,.68);
        }
      }
    }
  }
  staff(5,21,synth?'223,132,255':'218,174,128',synth?.65:.45,.68);
  staff(7,32,synth?'78,211,255':'129,171,190',synth?.76:.42,.68);
  // Keep the typography and the player on deep ink, including on phones.
  fill(stops(c.createLinearGradient(0,0,w,0),small?
    [[0,'#08101d94'],[.36,'#0a13214f'],[.65,'#101c2d00'],[1,'#0a132109']]:
    [[0,'#091320c9'],[.23,'#09131fc3'],[.39,'#0813208d'],[.57,'#08132100'],[1,'#0b15200a']]));
  fill(stops(c.createLinearGradient(0,0,0,h),small?
    [[0,'#0a101742'],[.35,'#0a101700'],[.565,'#0a10174c'],[.73,'#0a1017cb'],[1,'#0a1017']]:
    [[0,'#0a101744'],[.26,'#0a101700'],[.62,'#0a101700'],[.815,'#0a101799'],[1,'#0a1017']]));
  // A non-repeating grain pass dithers the gradients without running
  // getImageData over the entire viewport or touching the animation path.
  const tile=document.createElement('canvas');tile.width=331;tile.height=257;
  const grain=tile.getContext('2d'), buf=grain.createImageData(331,257);
  for(let i=0;i<buf.data.length;i+=4){
    const a=rand()+rand()-1,t=a<0?0:255;
    buf.data[i]=buf.data[i+1]=buf.data[i+2]=t;
    buf.data[i+3]=Math.round(Math.abs(a)*22);
  }
  grain.putImageData(buf,0,0);
  c.save();c.globalCompositeOperation='overlay';
  fill(c.createPattern(tile,'repeat'));c.restore();
  return {cx,cy,radius,w,h};
}

export function makeSky(canvas,lights) {
  const c=lights.getContext('2d');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let view,resize=0,last=-1, painted=false, electronic=document.body.classList.contains('synth');
  const draw=()=>{
    view=engraving(canvas,electronic);
    if(!view)return;
    lights.width=canvas.width;
    lights.height=canvas.height;
    c.scale(canvas.width/view.w,canvas.height/view.h);
  };
  const observer=new ResizeObserver(()=>{
    if(view?.w===canvas.clientWidth && view?.h===canvas.clientHeight)return;
    clearTimeout(resize);
    resize=setTimeout(draw,80);
  });
  observer.observe(canvas);
  draw();
  return (time,notes,synth=false)=>{
    if(electronic!==synth){
      electronic=synth;last=-1;
      draw();
    }
    if(!view || time===last)return;
    const {w,h,cx,cy,radius}=view;
    if (painted)c.clearRect(0,0,w,h);
    painted=false;last=time;
    if (time<0 || motion.matches)return;
    for(const note of notes){
      const age=time-note.t;
      if(age<0 || age>note.dur+.85)continue;
      if(electronic&&note.track==='kick'){
        c.globalAlpha=.36*clamp(1-age*4.5);
        c.strokeStyle='#ff99ce';c.lineWidth=2;
        c.beginPath();c.arc(cx,cy,radius*(1.01+age*.87),Math.PI,tau);c.stroke();painted=true;
        continue;
      }
      const a=Math.PI*(1.06+((note.pitch*31)%61)/70)+time*.012;
      const r=radius*[1.2,1.75,2.53,3.55][note.pitch%4];
      const x=cx+r*Math.cos(a),y=cy-Math.abs(r*Math.sin(a));
      const v=clamp((note.dur+.85-age)*1.4)*clamp(age*6)*(.5+.5*note.dyn);
      c.globalAlpha=v;
      c.fillStyle=stops(c.createRadialGradient(x,y,0,x,y,14),electronic?[[0,'#a9fbff'],[.15,'#84eaffaf'],[1,'#a888ff00']]:[[0,'#fff8db'],[.15,'#ffe8abaf'],[1,'#ffb87500']]);
      c.fillRect(x-14,y-14,28,28);
      c.fillStyle=electronic?'#b9faff':'#fff7cb';c.beginPath();c.arc(x,y,1.6,0,tau);c.fill();painted=true;
    }
  };
}
