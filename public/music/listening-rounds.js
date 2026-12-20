import { composerFor } from './modes.js';

// Pairs of independent streams in the same key, mode, tempo and meter.
// Some pairs use the same writing approach. Others contrast two approaches.
export const pairs={
  orchestra:[[57,83],[130,131],[19,225],[70,81],[18,59],[10,37],[44,71],[7,158],[39,176],[1,193]],
  synth:[[4,43],[66,71],[51,75],[38,86],[7,89],[6,98],[90,151],[117,152],[37,179],[170,195]]
};

export function passages(mode,seed){
  const c=composerFor(mode,seed);
  const synth=mode==='synth';
  let opening;
  for(let i=0;i<64;i++){
    const phrase=c.next(), {info}=phrase;
    if(info.piece!==1)break;
    if(!synth && info.theme!=='ante' || info.sectionBar)continue;
    if(!opening && info.section===(synth?'verse':'song'))opening=phrase;
    if(opening && info.section===(synth?'chorus':'arrival')){
      return {opening,answer:phrase,idea:synth?c.approach.name:c.piece.idea.name};
    }
  }
  throw Error('No theme and return for stream '+seed);
}

// Play each written line on the same piano at the same touch. Transpose
// only in whole octaves to keep an orchestration change from giving away
// the answer. Retain the real attack spacing, rubato and note lengths.
export function reduction({events,info},length){
  const line=events.filter(n=>n.primary && n.t>=info.t0-.02 && n.t<info.t0+length-.14);
  const mean=line.reduce((sum,n)=>sum+n.pitch,0)/line.length;
  const octave=12*Math.round((67-mean)/12);
  return line.map(n=>{
    const t=n.t-info.t0+.15;
    return {type:'note',track:'piano_mel',t,pitch:n.pitch+octave,dyn:.71,
      dur:Math.min(n.dur,length+.12-t),release:.31};
  });
}
