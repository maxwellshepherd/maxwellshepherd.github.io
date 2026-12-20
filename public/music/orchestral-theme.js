// Positions are in eighths. A mark is part of the composition. Later
// voice leading, articulation and cadence passes must respect that attack.
const mod=d=>(d%7+7)%7;
const tone=(root,d)=>[0,2,4].includes(mod(d-root));
const names={
  exchange:'Three short knocks and a delayed reply',
  vault:'A wide leap falls back by steps',
  pendulum:'Five notes turn against the meter',
  suspension:'A late entrance hangs over a change of bass',
  ground:'The same four bass notes under a changing tune',
  song:'A singing line with a shortened answer'
};
export function writeTheme(P,usable){
  const {arc,motif:m,homeMode:mode,theme}=P;
  const {E}=theme, beat=E/P.meter.beats;
  const draft=theme.notes;
  const id=arc==='ground'?'ground':arc==='dialogue'?'exchange':
    m.shape==='question'?'vault':m.feel==='flowing'||m.feel==='dotted'?'pendulum':
    arc==='slowburn'||m.shape==='sigh'||m.shape==='valley'||m.feel==='long'?'suspension':'song';
  const shape={exchange:'strike',vault:'sigh',pendulum:'terrace',suspension:'swell',ground:'swell',song:'sigh'}[id];
  const idea={id,name:names[id],shape};
  if(id==='ground')return idea;
  const chords=theme.chords.slice();
  // Route the bass to a chord that contains an exposed pitch. Choose
  // a related chord on the return in the main composer.
  const support=(degree,preferred)=>[preferred,degree,degree-2,degree-4].map(mod)
    .find(d=>tone(d,degree)&&usable(mode,d));
  const notes=[];
  const put=(pos,dur,deg,mark)=>notes.push({pos,dur,deg,mark,snap:!mark});
  const keep=(from,to)=>{
    for(const n of draft)if(n.pos<to && n.pos+n.dur>from){
      const start=Math.max(n.pos,from);
      put(start,Math.min(n.pos+n.dur,to)-start,n.deg);
    }
  };
  const d=draft[0].deg, up=m.steps[1]>0, long=m.durs[0]>=3;
  let steps,durs,delay=0;
  if(id==='exchange'){
    // The score travels in two four-bar packets. The music groups as
    // 3 + 3 + 2. Bar four starts the second question. Its missing pitch
    // belongs to the other desk one beat into the next packet.
    const base=mode==='phrygian'||m.shape==='arch'?0:d===7?4:d;
    const lean=base+(mode==='phrygian'||up?1:-1);
    const reply=support(lean,chords[1]);
    chords[0]=chords[3]=support(base,0);
    chords[1]=chords[4]=reply;
    chords[5]=support(base+2,chords[5]);
    // The draft dictates the spacing of the three attacks. A dotted
    // pickup becomes a short-long knock, while flowing notes bunch up.
    const taps=E===6?(long?[0,2,3]:m.durs[1]===1?[0,1,3]:[0,1,2]):
      m.feel==='dotted'?[0,3,4]:long?(m.durs[2]%2?[0,2,5]:[0,2,4]):
      m.durs[1]===1?[0,2,3]:m.durs[1]%2?[0,1,3]:[0,1,2];
    const knock=at=>taps.forEach((pos,j)=>put(at+pos,.76,base,j===2?'accent':'short'));
    knock(0);
    const arrive=taps[2]+1;
    put(arrive,E-arrive,lean,'lean');
    put(E,E-beat,lean+(m.steps[2]<m.steps[1]?-2:2));
    put(2*E,beat,base+2);
    put(2*E+beat,beat*.75,base+1);
    knock(3*E);
    put(4*E+beat,E-beat,lean,'lean');
    put(5*E,E-beat,base+2,'held');
    // The early statement leaves the neighbour unresolved. The return
    // brings it home, with the roles reversed.
    const home=base>=4?7:0;
    const tension=home+Math.sign(lean-base);
    chords[6]=support(tension,reply);
    put(6*E,beat,home+2);
    put(6*E+beat,E-beat,tension,'lean');
    put(7*E,E,home,'resolve');
    steps=[0,0,0,lean-base];
    durs=[taps[1],taps[2]-taps[1],1,E-arrive];
  }else if(id==='vault'){
    // The wide interval is exposed early. On the second entrance the
    // expected leap is delayed, then the tail spills across bar four.
    const direction=d>=4 && m.steps[2]<m.steps[1]?-1:1;
    const base=d>=4 && direction===1?d-7:d;
    const leap=direction*(m.steps[1]===4?7:m.steps[1]===3?5:4);
    const lift=base+leap, start=long?2:1;
    const turn=E===8 && m.durs[1]<=3?2:1;
    if(direction<0)idea.name='A falling leap climbs back by steps';
    chords[0]=support(lift,chords[0]);
    chords[4]=support(lift,chords[4]);
    steps=[0,leap,leap-direction,leap-2*direction];
    durs=[start,E-start-1-turn,turn,1];
    const reach=(at,gap)=>{
      put(at,start-.25,base,'short');
      put(at+start+gap,durs[1]-gap,lift,'accent');
      put(at+E-1-turn,turn,lift-direction,'step');
      put(at+E-1,1,lift-2*direction,'step');
    };
    reach(0,0);
    put(E,beat,lift-3*direction);
    put(E+beat,E-beat-1,lift-4*direction);
    keep(2*E,3*E);
    put(3*E+beat,Math.min(beat,E-beat-1),base+2*direction);
    put(4*E-1,1,base+direction);
    reach(4*E,1);
    keep(5*E,8*E);
  }else if(id==='pendulum'){
    const span=(up?1:-1)*(Math.abs(m.steps[1])>=3?3:2);
    const turn=m.steps[2]===0?-span:m.steps[2]>m.steps[1]?span+1:span;
    steps=[0,span,0,turn,m.steps.at(-1)>0?1:-1];
    durs=[1,1,1,1,1];
    if(long || m.feel==='dotted')durs[m.durs.indexOf(Math.max(...m.durs))%5]=2;
    const cycle=idea.cycle=durs.reduce((a,b)=>a+b,0);
    // Keep the pattern running across bar lines and move the bass
    // independently under it. Stop short of the anticipated last note.
    const start=d>5?d-2:d;
    const low=Math.min(start,start+span);
    chords[0]=chords[1]=chords[4]=support(start,low);
    for(const at of [0,4*E]){
      let t=0;
      for(let j=0;j<2;j++){
        const root=at && j?start+Math.sign(span):start;
        for(let i=0;i<5;i++){
          put(at+t,durs[i]-.16,root+steps[i],i===0?'accent':'step');
          t+=durs[i];
        }
      }
    }
    // After the displacement is clear, interrupt it. Let the head of
    // the third turn open out over a moving bass, missing the last hit.
    const hinge=2*cycle, width=3*E-hinge;
    put(hinge,1,start,'accent');
    put(hinge+1,Math.floor(width/2)-1,start+span);
    put(hinge+Math.floor(width/2),1,start);
    put(3*E-2,1.65,start+turn);
    put(3*E+1,beat,start+span);
    put(4*E-2,1,start);
    keep(6*E,8*E);
    // The five-attack pattern is an independent rhythmic cycle. Give
    // the development a bar-length version with a lengthened last note.
    durs[4]+=E-cycle;
  }else if(id==='suspension'){
    // The note across the barline stays still as the bass changes.
    const top=d<2?d+4:d;
    const other=[top-2,top-4,top].map(mod)
      .filter(root=>usable(mode,root) && root!==chords[0]);
    chords[0]=support(top,chords[0]);
    chords[1]=other.find(root=>root!==chords[0])??chords[0];
    delay=m.durs[0]%2===0?beat:1;
    const dip=up?1:-1;
    put(delay,E+beat-delay,top,'held');
    put(E+beat,1,top+dip,'step');
    put(E+beat+1,E-beat-1,top,'held');
    keep(2*E,3*E);
    put(3*E+delay,1,top-2);
    put(3*E+delay+1,E-delay-1,top-1);
    put(4*E+delay,E-delay,top,'held');
    keep(5*E,8*E);
    steps=[0,dip,0];durs=[E+beat-delay,1,E-beat-1+delay];
  }else{
    // Leave the more lyrical drafts space to sing. Let the answer
    // begin on the last beat of the question, then breathe.
    keep(0,3*E);
    put(3*E,E-beat-1,draft.find(n=>n.pos===3*E).deg);
    put(4*E-beat,beat,d,'held');
    keep(4*E,8*E);
    steps=m.steps.slice();durs=m.durs.slice();
  }
  notes.sort((a,b)=>a.pos-b.pos);
  theme.notes=notes;
  theme.chords=chords;
  P.motif={...m,steps,durs,bars:durs.reduce((a,b)=>a+b,0)/E};
  P.motif0={steps:steps.slice(),durs:durs.slice(),bars:P.motif.bars};
  return {...idea,delay};
}

// Stretch the *written* rhythm, including its dotted note. Each return
// keeps the original turn audible before the melodic line breaks away.
// All positions remain relative to the eight-bar theme, in eighths.
export function pendulumReturn(theme,half,cycle,main){
  const E=theme.E, answer=half.startsWith('cons'), again=half.endsWith('2');
  const at=answer?4*E:0;
  const cell=theme.notes.slice(0,5);
  const start=cell[0].deg;
  const direction=Math.sign(cell[1].deg-start);
  const notes=[];
  const put=(pos,dur,deg,mark)=>notes.push({pos:at+pos,dur,deg,mark,snap:!mark});
  if(answer){
    // Answer the little outburst in half time. On the last pass
    // sing its inversion and keep the written route to the cadence.
    for(const n of cell){
      const degree=again?2*start-n.deg:n.deg;
      put(n.pos*2,(n.dur+.16)*2-.08,degree,n.pos?undefined:'accent');
    }
    return notes.concat(theme.notes.filter(n=>n.pos>=6*E));
  }
  if(again){
    // Withhold the first downbeat and sequence the figure in the
    // opposite direction. Leave the low voices to finish the bar.
    for(const n of cell)put(E-cycle+n.pos,n.dur,2*start-n.deg,n.pos?undefined:'accent');
  }else notes.push(...cell);
  if(main && !again){
    // The big statement carries the second accent *across* the beat.
    for(const n of cell)put(cycle+n.pos,n.dur,n.deg+direction);
  }else{
    put(E, E-2, start+direction*2);
    put(2*E-2, 1, start+direction);
  }
  put(2*E, E-2, start-direction);
  put(3*E-2, 1, start);
  put(3*E-1, 1, start+direction);
  put(3*E, E-1, start+(again?-2:3)*direction);
  return notes;
}

// A sung answer starts from the same pitches, but takes a breath where
// the previous phrase landed. Stretch one interval over the beat and
// arrive at the written cadence in the original time.
export function singingAnswer(theme,again){
  const {E,notes}=theme;
  const answer=notes.filter(n=>n.pos>=4*E);
  const head=answer.filter(n=>n.pos<6*E);
  const tail=answer.filter(n=>n.pos>=6*E);
  if(head.length<3 || head.at(-1).pos+head.at(-1).dur>6*E)return answer;
  const out=[];
  const put=(i,pos,dur)=>out.push({...head[i],pos:4*E+pos,dur});
  if(again){
    // Start at the turn, then echo the first two notes quietly.
    const high=head.reduce((best,n,i)=>n.deg>head[best].deg?i:best,0);
    put(high,1,E-2);
    put(0,E-1,2);
    put(1,E+1,E-2);
  }else{
    const middle=Math.floor(head.length/2);
    put(0,1,1);
    put(1,2,E-3);
    put(middle,E-1,2);
    put(head.length-1,E+1,E-1);
  }
  return out.concat(tail);
}
