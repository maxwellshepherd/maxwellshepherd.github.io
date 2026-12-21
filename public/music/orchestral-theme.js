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
export function writeTheme(P,usable,rand){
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
    // The soloist's own aside, different in every dialogue.
    const aside=Math.floor(rand()*4);
    if(aside===1 && beat===2){
      put(2*E,3,base+4);
      put(2*E+3,1,base+3,'step');
      put(2*E+4,1.5,base+2);
    }else if(aside===2 && beat===2){
      for(const [i,d] of [4,3,2,1].entries())put(2*E+i,i===3?E-4.5:1,base+d,i%2?'step':undefined);
    }else if(aside===3){
      put(2*E,E-beat,base+4);
      put(3*E-beat,beat*.75,base+2);
    }else{
      put(2*E,beat,base+2);
      put(2*E+beat,beat*.75,base+1);
    }
    knock(3*E);
    put(4*E+beat,E-beat,lean,'lean');
    if(rand()<.5)put(5*E,E-beat,base+2,'held');
    else{
      put(5*E,beat,base+2,'held');
      put(5*E+beat,E-beat,base+4,'held');
    }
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
  // Broaden the bare tune. Its ornaments belong to the original pace.
  const head=(theme.plain||notes).filter(n=>n.pos>=4*E && n.pos<6*E);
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

// Turn the outline of a theme into something a voice would sing. The draft
// moves between chord tones. Try many small changes to it: fill a third,
// dot a rhythm, or delay a long note with the step above. Keep the version
// with the best balance of steps, leaps and accented dissonance. Marked
// attacks are the identity of the theme and never move.
export function singTheme(theme,{beats,scale,rand}){
  const {E,chords}=theme, beat=E/beats;
  const semis=d=>12*Math.floor(d/7)+scale[mod(d)];
  const rootAt=pos=>chords[Math.min(7,Math.floor(pos/E+1e-6))];
  const fits=(d,pos)=>tone(rootAt(pos),d);
  const settle=(d,pos)=>fits(d,pos)?d:[d-1,d+1].filter(x=>fits(x,pos))
    .sort((a,b)=>Math.abs(semis(a)-semis(d))-Math.abs(semis(b)-semis(d)))[0]??d;
  theme.plain=theme.notes;
  let line=theme.notes.map(n=>({...n,deg:n.mark?n.deg:settle(n.deg,n.pos),fixed:!!n.mark}));
  // Decide first where this theme will lean. Some answers simply arrive.
  const wanted=2+Math.floor(rand()*2.4), sighs={3:rand()<.6,7:rand()<.45};
  const draft=line, breadth=Math.max(...draft.map(n=>n.deg))-Math.min(...draft.map(n=>n.deg));
  const heardAt=(ns,t)=>ns.findLast(n=>n.pos<=t)??ns[0];
  const joined=(a,b)=>b && a.pos+a.dur>b.pos-.6;
  const whole=x=>Math.abs(x-Math.round(x))<.01;

  function cost(ns){
    let c=0,steps=0,moves=0,run=1;
    const top=Math.max(...ns.map(n=>n.deg));
    const tops=ns.filter(n=>n.deg===top);
    c+=1.3*(tops.length-1);
    if(!tops.some(n=>n.pos>=4*E && n.pos<7*E))c+=1.6;
    const leans=ns.filter(n=>n.mark==='lean');
    c+=1.5*Math.abs(leans.length-wanted);
    // Stay close to the shape that was drafted, and keep it moving.
    const range=top-Math.min(...ns.map(n=>n.deg));
    c+=1.4*Math.max(0,Math.min(breadth,7)-range)+1.2*Math.max(0,range-Math.max(breadth,8));
    c+=1.2*Math.max(0,draft.length-ns.length);
    let drift=0;
    for(let t=0;t<7*E;t+=beat)drift+=Math.abs(heardAt(ns,t).deg-heardAt(draft,t).deg);
    c+=2.6*Math.max(0,drift/(7*beats)-.35);
    for(const n of ns)if(!n.fixed && n.pos<7*E && n.pos%(4*E)<3*E)c+=.9*Math.max(0,n.dur-.63*E);
    for(const [i,n] of leans.entries()){
      const bar=Math.floor(n.pos/E);
      if(bar===3||bar===7)c+=sighs[bar]?-1.1:2.2;
      if(n.pos%E)c+=.8;
      if(n.deg===top)c-=.5;
      if(i && n.pos-leans[i-1].pos<=E)c+=1.5;
      if(semis(n.deg)-semis(rootAt(n.pos))===1)c+=.8;
    }
    for(let i=0;i<ns.length;i++){
      const n=ns[i],next=ns[i+1],prev=ns[i-1];
      if(n.moved)c+=.5;
      if(!n.fixed && !fits(n.deg,n.pos)){
        if(n.mark==='lean'){
          if(!joined(n,next) || next.deg!==n.deg-1 || !fits(next.deg,next.pos))c+=9;
          if(prev && Math.abs(n.deg-prev.deg)>4)c+=2;
        }else if(!prev || !next || Math.abs(n.deg-prev.deg)!==1 || Math.abs(next.deg-n.deg)!==1)c+=7;
        else if(n.dur>=beat && n.pos%beat===0)c+=1.6;
      }
      if(!next)continue;
      run=Math.abs(next.dur-n.dur)<.3?run+1:1;
      if(run>4)c+=.7;
      if(next.pos-n.pos-n.dur>1.1)continue;
      const d=next.deg-n.deg,wide=Math.abs(d),gap=Math.abs(semis(next.deg)-semis(n.deg));
      moves++;
      if(wide===1)steps++;
      if(!wide)c+=n.fixed&&next.fixed?0:next.mark==='lean'?.3:2;
      if(wide>5)c+=1.6*(wide-5);
      if(gap===6||gap>9&&gap!==12)c+=1.8;
      const after=ns[i+2];
      if(after && wide>=3 && !(Math.sign(after.deg-next.deg)===-Math.sign(d) && Math.abs(after.deg-next.deg)<=2))c+=1;
      if(after && d && after.deg===n.deg)c+=n.fixed&&after.fixed?0:1.1;
    }
    c+=9*Math.abs(steps/Math.max(1,moves)-.56);
    const lengths=new Set(ns.map(n=>Math.round(n.dur)));
    c+=lengths.size<2?5:lengths.size<3?2:0;
    const rhythm=b=>ns.filter(n=>n.pos>=b*E && n.pos<(b+1)*E).map(n=>Math.round(n.pos-b*E)).join();
    for(let b=0;b<8;b++){
      if(b%4 && rhythm(b)===rhythm(b-1))c+=.9;
      c+=1.4*Math.max(0,ns.filter(n=>n.pos>=b*E && n.pos<(b+1)*E).length-(E===6?4:5));
    }
    return c;
  }

  // Each change returns a new line, or nothing when it does not apply.
  const change={
    fill(ns,i){
      const n=ns[i],next=ns[i+1];
      if(n.fixed || n.mark==='lean' || !joined(n,next) || Math.abs(next.deg-n.deg)!==2)return;
      const at=next.pos-1;
      if(!whole(at) || at-n.pos<1)return;
      return [...ns.slice(0,i),{...n,dur:at-n.pos},
        {pos:at,dur:1,deg:(n.deg+next.deg)/2,mark:'step',snap:false},...ns.slice(i+1)];
    },
    dot(ns,i){
      const n=ns[i],next=ns[i+1];
      if(E===6 && beat===3 || n.fixed || !next || next.fixed || n.mark || next.mark || n.pos%beat
        || Math.abs(n.dur-2)>.1 || Math.abs(next.dur-2)>.1 || next.pos-n.pos!==2)return;
      return [...ns.slice(0,i),{...n,dur:3},{...next,pos:next.pos+1,dur:1},...ns.slice(i+2)];
    },
    lean(ns,i){
      const n=ns[i];
      if(n.fixed || n.mark || !whole(n.pos) || n.pos%beat || !fits(n.deg,n.pos))return;
      const len=beat===3?(n.dur>=5.5?3:n.dur>=2.9?2:0):n.dur>=3.9?2:n.dur>=2.9?1:0;
      if(!len)return;
      return [...ns.slice(0,i),{...n,dur:len,deg:n.deg+1,mark:'lean',snap:false},
        {...n,pos:n.pos+len,dur:n.dur-len},...ns.slice(i+1)];
    },
    move(ns,i,by){
      const n=ns[i];
      if(!i || n.fixed || n.mark==='lean' || n.pos>=7*E)return;
      const deg=n.deg+by, inside=fits(deg,n.pos);
      if(!inside && n.dur>beat+.1)return;
      return [...ns.slice(0,i),{...n,deg,moved:true,mark:inside?undefined:'step',snap:inside},...ns.slice(i+1)];
    },
    tie(ns,i){
      const n=ns[i],next=ns[i+1];
      if(n.fixed || !joined(n,next) || next.fixed || n.mark || next.mark
        || Math.floor(n.pos/E)!==Math.floor(next.pos/E))return;
      return [...ns.slice(0,i),{...n,dur:next.pos+next.dur-n.pos,moved:true},...ns.slice(i+2)];
    },
  };
  const names=['fill','fill','lean','lean','dot','move','move','tie'];
  const twin=(ns,n)=>n.pos<2*E||n.pos>=4*E&&n.pos<6*E
    ?ns.findIndex(x=>x.pos===n.pos+(n.pos<2*E?4*E:-4*E) && Math.abs(x.dur-n.dur)<.01):-1;
  let best=line,value=cost(line);
  for(let round=0;round<3;round++){
    let current=line,score=cost(line);
    for(let k=0;k<150;k++){
      const name=names[Math.floor(rand()*names.length)];
      const i=Math.floor(rand()*current.length), by=[-2,-1,1,2][Math.floor(rand()*4)];
      const source=current[i];
      let trial=change[name](current,i,by);
      if(!trial)continue;
      // Question and answer share their opening. Ornament both alike.
      const j=twin(trial,source);
      const both=j>=0 && change[name](trial,j,by);
      if(both && cost(both)<cost(trial)+1.2)trial=both;
      const c=cost(trial);
      if(c<score || rand()<Math.exp((score-c)*2.2)*(1-k/150)){current=trial;score=c;}
      if(c<value){best=trial;value=c;}
    }
  }
  theme.notes=best.map(({moved,fixed,...n})=>n);
  return theme;
}
