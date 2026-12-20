// One high point per musical thought. Times are in beats. A sustained
// arrival or a note leaning into its resolution can outweigh a higher
// passing note. The same curve can be sampled by every player in a doubling.
export function phraseShape(notes, gesture='swell') {
  const first=notes[0].at, last=notes.at(-1);
  const end=last.at+last.length;
  const phase=t=>Math.max(0,Math.min(1,(t-first)/(end-first)));
  // The same markings drive the electronic filter and the orchestral
  // pressure curves. Sample stair steps at note boundaries, never mid-bow.
  if(gesture==='strike')return {focus:0,arc:t=>Math.exp(-3.8*phase(t))};
  if(gesture==='sigh'){
    const focus=Math.min(1,notes.length-1), peak=notes[focus].at;
    return {focus,arc:t=>t<peak?.66:1-.91*Math.sqrt(Math.max(0,(Math.min(t,end)-peak)/(end-peak)))};
  }
  if(gesture==='terrace')return {focus:notes.length-1,arc:t=>{
    const i=Math.max(0,notes.findLastIndex(n=>n.at<=t+.0001));
    return .14+.86*i/Math.max(1,notes.length-1);
  }};
  let best=-Infinity, focus=0;
  for (const [i,n] of notes.entries()) {
    const before=notes[i-1], after=notes[i+1];
    const position=(n.at+.35*n.length-first)/(end-first);
    const leap=before?Math.min(5,Math.abs(n.pitch-before.pitch)):0;
    const turns=before && after && n.pitch>before.pitch && n.pitch>after.pitch;
    const score=.19*n.pitch+.18*leap+.56*Math.min(1.65,n.length)
      + (turns?.54:0)+(n.lean?.86:0)-2.2*Math.abs(position-.58)
      - (n.length<.42?.68:0)-(after?0:.93);
    if (score>best) { focus=i; best=score; }
  }
  const peak=notes[focus], at=peak.at+Math.min(.52,peak.length*.4);
  function arc(t) {
    const x=t<at?(t-first)/(at-first):(end-t)/(end-at);
    return .5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,x)));
  }
  return {focus,arc};
}
