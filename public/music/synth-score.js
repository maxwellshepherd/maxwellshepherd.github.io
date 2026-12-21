import { pads, plucks } from './synth-palette.js';
import { phraseShape } from './phrasing.js';
import { approaches, orchestration, rotatingAccents } from './synth-writing.js';

// A piece is planned in scale degrees. Each call to next performs four bars
// of it. All durations in the writing routines are sixteenths, including rests.
export function randomSource(seed) {
  let s=seed>>>0;
  return ()=>{
    let x=s=(s+0x6d2b79f5)>>>0;
    x=Math.imul(x^(x>>>15),x|1);
    x^=x+Math.imul(x^(x>>>7),x|61);
    return ((x^(x>>>14))>>>0)/4294967296;
  };
}
const mod=(x,n)=>(x%n+n)%n;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const scale=[0,2,4,5,7,9,11];
const step=d=>scale[mod(d,7)]+12*Math.floor(d/7);
const sharp='C C# D D# E F F# G G# A A# B'.split(' ');
const flat='C Db D Eb E F Gb G Ab A Bb B'.split(' ');
const degree=(ch,d)=>mod(d-ch,7);
const triad=(ch,d)=>[0,2,4].includes(degree(ch,d));
const closest=(list,p)=>list.reduce((a,b)=>Math.abs(p-b)<Math.abs(p-a)?b:a);
const major=['I','ii','iii','IV','V','vi'];
const minor=['III','iv','v','VI','VII','i'];
const palette=[
  {name:'A singing lead over a steady pulse',bpm:[112,116,118,120,122,124,126],swing:.012},
  {name:'Wide saws and a bouncing bass',bpm:[122,124,126,128,130,132,136,138],swing:.006},
  {name:'Sixteenth notes and a pulsing bass',bpm:[110,112,115,118,120,123,126,128],swing:.008},
  {name:'Clipped chords and a broken beat',bpm:[110,112,114,116,120,122,124,126],swing:.065}
];
// One-character internal chord numbers use the relative major, even in minor.
// The chorus chooses its own loop. The middle eight gives the bass a new route.
const minorLoops=['6415','6145','6451','4655','4165','4516','6425','6154','4566','6435','6645','4615'];
const majorLoops=['1564','4156','1645','4516','5164','6415','1456','4165','6251','2516'];
const lifts=['2455','4455','4265','4565','2165','4453','2415'];
const bridges=['2465','4365','2145','2645','4636','2566'];
const forms=[
  ['intro4','verse8','lift4','chorus8','refrain8','verse8','lift8','chorus8','break8','finale16','outro4'],
  ['intro4','verse8','lift8','chorus8','drop8','verse8','lift4','chorus8','bridge8','finale8','drop8','outro4'],
  ['intro4','verse8','chorus8','refrain8','bridge8','verse8','lift4','chorus8','drop8','finale8','outro4'],
  ['intro4','verse8','lift4','drop8','chorus8','break8','lift4','drop8','bridge8','finale8','outro4'],
  ['intro4','verse4','lift4','chorus8','drop12','verse4','lift4','chorus8','break4','finale8','outro4'],
  ['intro4','verse12','chorus8','bridge8','verse8','lift4','chorus8','break8','finale8','outro4']
];
const shapeNames=['A refrain after the chorus','A chorus into a drop','An early chorus','A drop before the chorus',
  'Two short verses around a long instrumental','A long verse and a quiet middle eight'];
const gridNames=['Upbeats in pairs','Long note on the downbeat','A late entrance','Pushing ahead','Short calls','Quick pickup','A stop and a skip','A long first breath'];
// Attack, time to release. Alignment with a strong beat is a property of
// the phrase, not a random decision for each note.
const grids=[
  [[0,3],[3,2],[6,5],[12,2],[14,6],[21,2],[24,2],[26,4]],
  [[0,6],[6,2],[9,2],[12,2],[14,2],[16,5],[22,2],[24,6]],
  [[2,2],[4,2],[6,4],[10,2],[12,5],[18,2],[20,2],[23,5]],
  [[0,2],[2,2],[4,3],[7,5],[14,2],[16,3],[19,3],[22,6]],
  [[0,2],[3,2],[6,4],[11,2],[14,4],[20,2],[23,2],[26,4]],
  [[0,1],[1,2],[4,5],[10,2],[12,3],[16,3],[19,2],[22,7]],
  [[0,3],[4,3],[7,4],[13,1],[14,2],[17,2],[20,3],[24,5]],
  [[0,7],[8,2],[10,2],[12,3],[16,2],[18,2],[20,2],[22,7]]
];
const contours=[
  [0,0,2,1,0,-2,-1,0],[0,1,3,2,1,0,-1,-2],[0,-1,-2,-1,2,2,1,0],
  [0,2,3,2,0,-1,0,2],[0,0,-1,-2,-4,-3,-2,-2],[0,-2,0,3,2,1,0,-1],
  [0,1,0,-2,-2,0,1,0],[0,-1,0,2,4,2,1,0],[0,2,0,2,3,2,0,-2]
];
const contourNames=['A repeated note leaps up','A rise and a long descent','A dip before the leap','Two climbing phrases','Falls in small steps','Two wide jumps','Circles the first note','A high arch','An insistent two-note call'];
const arpPaths=[
  [0,2,3,2,1,2,3,2],[0,2,1,3,2,1,2,1],[1,3,2,1,3,2,1,2],
  [0,1,2,3,2,1,3,2],[2,1,0,2,1,0,1,3],[0,3,1,2,3,1,2,3]
];
const arpNames=['Two peaks over one chord','A low note and a high reply','A figure in threes','A climb and a turn','A falling ripple','Octaves with inner steps'];
const gates=[
  [1,.36,.63,.79,.28,.7,.92,.42],
  [.18,.79,1,.32,.28,.65,.88,.27],
  [.84,.23,.48,1,.24,.47,.89,.2,.49,.88,.25,.55,.9,.5,.65,.42]
];
const bassNames=['Notes between the kicks','A long bass pulse','A syncopated bounce','Alternating octaves','A broken octave figure'];
const bassLines=[
  [[0,1.7],[2,1.7],[6,1.7],[10,1.7],[14,1.7]],
  [[0,5.6],[6,1.6],[8,5.5],[14,1.65,12]],
  [[0,2.7],[3,2.5],[6,1.65],[8,2.45],[11,2],[14,1.55,12]],
  [[0,1.7],[2,1.5,12],[4,1.7],[6,1.6,12],[8,1.7],[10,1.4,12],[12,1.6],[14,1.65,12]],
  [[0,2.5],[3,1.5,12],[6,1.9],[9,1.4,12],[11,2.4],[14,1.5,7]]
];
const textureNames=['Space after the first call','The backing answers the pluck','A reply from the bass','A muted beat enters after the reply'];
const leadNames=['A breathy vowel','A bright stack of saws','A sliding pulse wave','A chopped vowel'];
const energies={intro:.26,verse:.52,lift:.68,chorus:.89,refrain:.86,break:.32,drop:.94,bridge:.45,finale:.98,outro:.35};
const high=s=>['chorus','refrain','drop','finale'].includes(s);
const quiet=s=>['intro','break','bridge','outro'].includes(s);

// Two-bar drum parts. A song keeps its backbeat when the bass drops
// out. The second bar gives the same groove a different pick-up.
const grooves=[
  {name:'Four on the floor',kick:[[0,4,8,12],[0,4,8,12]],back:[4,12],hats:[2,6,10,14]},
  {name:'A skipping two-step',kick:[[0,6,10],[0,3,7,10]],back:[4,12],hats:[2,7,10,14],
    bass:[[0,2.6],[5,1.65],[8,1.7],[11,2.6],[14,1.65,12]]},
  {name:'Half time with a late kick',kick:[[0,6,11],[0,3,10,14]],back:[8],hats:[2,6,9,14],
    bass:[[0,6.4],[7,1.5,12],[10,5.4]]},
  {name:'Accents in groups of three, three and two',kick:[[0,6,12],[0,6,10,12]],back:[4,12],hats:[0,3,6,8,11,14],
    bass:[[0,2.6],[3,2.6],[6,1.65,12],[8,2.55],[11,2.5],[14,1.65,12]]},
];

// The two-bar ideas were written separately. Sing them as one line now
// that we know the ties, rests and exact overlaps with each bass note.
// Keep the hook's contour, favour a step out of a dissonance, and let
// a common tone or a ninth ring across the bar.
function connectLine(line,loop,tonic,answer=false) {
  let paths=[{cost:0}];
  for (const [i,n] of line.entries()) {
    const prev=line[i-1], end=n.start+n.len;
    const target=prev?n.degree-prev.degree:0;
    const next=[];
    const adjacent=prev?.signature || line[i+1]?.signature;
    const freedom=n.signature?0:adjacent?4:2;
    for (let d=n.degree-freedom;d<=n.degree+freedom;d++) {
      const pitch=tonic+step(d);
      let cost=Math.abs(n.degree-d)*(n.j<=2?2.35:1.65), lean=false;
      if (answer) {
        if (!i && d!==n.degree)continue;
        if (i===line.length-1)cost+=Math.abs(n.degree-d)*3;
        cost+=Math.max(0,pitch-82,55-pitch)*4;
      }
      for (let t=n.start;t<end;) {
        const bar=Math.floor(t/16), root=+loop[bar%4]-1;
        const stop=Math.min(end,16*(bar+1)), held=stop-t;
        const interval=mod(step(d)-step(root),12);
        lean=!triad(root,d);
        if (lean) {
          const harsh=[1,5,6,8].includes(interval);
          cost+=Math.max(0,held-1.6)*(harsh?1.5:.22);
          if (n.j===7 && held>=3) cost+=harsh?3:.75;
        }
        t=stop;
      }
      let best;
      for (const path of paths) {
        let value=path.cost+cost;
        if (prev) {
          const move=d-path.d, leap=Math.abs(pitch-path.pitch);
          const joined=n.start-prev.start-prev.len<=1.25;
          value+=Math.max(0,leap-(joined?5:6))*(joined?1.8:1.2);
          if (joined && path.lean && leap>2) value+=1.15;
          if (answer) {
            // Rearticulating the hook is intentional. In a new reply,
            // avoid getting stuck on a chord tone while aiming for it.
            if(!move)value+=path.prev.d===d?12:3.2;
            if(leap>5)value+=(leap-5)*2;
            if(i===line.length-1 && leap>0 && leap<=2)value-=1.1;
          }
          if (n.j>0) {
            if (Math.sign(move)!==Math.sign(target)) value+=1.15;
            if (!move && target) value+=1;
          }
        }
        if (!best || value<best.cost) best={cost:value,d,pitch,lean,prev:path};
      }
      next.push(best);
    }
    paths=next;
  }
  let path=paths.sort((a,b)=>a.cost-b.cost)[0];
  for (let i=line.length-1;i>=0;i--,path=path.prev) {
    line[i].degree=path.d;
    line[i].pitch=path.pitch;
  }
}

// Keep the call intact. On a return, write a new second two bars with
// the original rhythm as a skeleton. The destination comes first, then
// the singer works back towards the first note of the answer.
function varyAnswer(line,offset,loop,tonic,mode,home,nextRoot,peak=0) {
  const answer=line.filter(n=>n.start>=offset+32).map(n=>({...n}));
  if (answer.length<4) return line;
  const last=answer.at(-1), root=+loop[3]-1;
  const soaring=mode==='soar', rising=mode==='rise' || soaring;
  const target=soaring?peak+1:last.degree+(rising?2:mode==='fall'?-2:0);
  const landing=(soaring?seq(5,i=>peak+1+i):seq(11,i=>last.degree+i-5))
    .filter(d=>triad(root,d) && tonic+step(d)>=57 && tonic+step(d)<=(soaring?84:82));
  if(!landing.length)return varyAnswer(line,offset,loop,tonic,'rise',home,nextRoot);
  const cost=d=>Math.abs(d-target)+(triad(nextRoot,d)?0:1.4)+
    (mode==='resolve' && mod(d,7)===home?-3:0)+(d===last.degree && mode!=='resolve'?2:0);
  const goal=landing.sort((a,b)=>cost(a)-cost(b))[0];
  if (mode==='space' || mode==='resolve') {
    // Broaden one syllable, leaving the next strong beat clear.
    const i=mode==='space'?1:answer.length-3;
    const [a,b]=answer.slice(i,i+2);
    a.len=Math.min(8,b.start+b.len-a.start)-.35;
    answer.splice(i+1,1);
  }
  last.degree=goal;
  if(mode==='resolve')last.len=Math.min(offset+62-last.start,last.len+1);
  const approach=rising?-1:mode==='fall'?1:Math.sign(answer[0].degree-goal)||1;
  const n=answer.length;
  for (let j=n-2;j>=1;j--) {
    const note=answer[j], distance=n-1-j;
    const aim=goal+approach*Math.min(3,distance);
    const center=distance===1?aim:Math.round((aim+note.degree)/2);
    note.degree=clamp(center,answer[j+1].degree-3,answer[j+1].degree+3);
  }
  connectLine(answer,loop,tonic,true);
  return line.filter(n=>n.start<offset+32).concat(answer);
}

// The drop has its own tune. Shrink the call to a one-bar riff, move it to
// every chord, then break the pattern in the fourth bar.
function dropRiff(hook,attacks,loop,tonic,offset,pass,roof) {
  const beats=attacks.filter(a=>a<14).slice(0,3), count=beats.length;
  const notes=[];
  const centre=pass%2?77:73;
  const put=(start,len,degree,j)=>notes.push({start:offset+start,len,degree,pitch:tonic+step(degree),j,signature:true});
  for(let b=0;b<4;b++){
    const root=+loop[b]-1,k=16*b;
    const tones=seq(27,i=>i-6).filter(d=>triad(root,d) && tonic+step(d)>=60 && d<=roof);
    // Stay under the top of the chorus. The finale needs that space.
    let cell,height=centre;
    do cell=quote(hook,root,tonic,height,count).map(n=>n.degree);
    while(Math.max(...cell)>roof && (height-=2)>62);
    if(b===3){
      if(pass%2){
        // Climb the chord in even steps towards the next section.
        const start=Math.max(0,tones.findIndex(d=>d>=cell[0]-2));
        const climb=seq(5,i=>tones[Math.min(tones.length-1,start+[0,1,0,2,3][i])]);
        for(const [i,at] of [0,3,6,8,11].entries())put(k+at,i===4?4:2,climb[i],i%3);
      }else{
        put(k+beats[0],Math.min(1.8,beats[1]-beats[0]),cell[0],0);
        put(k+beats[1],Math.min(4,14-beats[1]),cell[1],1);
      }
      continue;
    }
    for(const [j,at] of beats.entries()){
      let d=cell[j];
      // The third time, the last hit reaches for the next note of the chord.
      if(b===2 && j===count-1)d=tones.find(x=>x>d)??d;
      put(k+at,Math.min(j===count-1?3.4:2.6,(beats[j+1]??16)-at),d,j);
    }
    // Answer the riff in the empty half of every second bar.
    const rest=beats.at(-1)+4;
    if(b===1 && rest<=12){
      const near=tones.slice().sort((x,y)=>Math.abs(x-cell[count-1])-Math.abs(y-cell[count-1]));
      put(k+rest,1.6,near[0],0);
      if(near[1]!==undefined && rest+2<16)put(k+rest+2,1.8,near[1],1);
    }
  }
  return notes;
}

// How far each section sits below the chorus. The drums and bass carry
// most of the level, so they step back furthest.
const steppedBack={kick:1,bass:1,clap:.9,snap:.8,hat:.8,open:.8,shaker:.8,chords:.7,pad:.5,pluck:.5,pulse:.7,lead:.42};
const depths={verse:.36,lift:.2,bridge:.16,break:.12};

// Transpose the rhythm and intervals of the hook's first few syllables
// as one unit. Choose a starting note that belongs to the new chord.
function quote(hook,root,tonic,centre,count) {
  const cell=hook.slice(0,count);
  const notes=seq(27,i=>i-6).filter(d=>triad(root,d));
  let best, score=Infinity;
  for (const base of notes) {
    const pitches=cell.map(n=>base+n.degree-cell[0].degree);
    let cost=0;
    for (const [j,d] of pitches.entries()) {
      const gap=Math.abs(tonic+step(d)-centre);
      cost+=gap*.3+Math.max(0,gap-6)*3;
      if (!triad(root,d)) cost+=j===count-1?2.6:.65;
    }
    if (cost<score) { best=pitches; score=cost; }
  }
  return best.map((d,i)=>({pitch:tonic+step(d),degree:d,at:cell[i].start-cell[0].start}));
}

export class SynthComposer {
  constructor(seed){
    this.random=randomSource(seed);
    // Sound selection never advances the melody, harmony or drum RNG.
    this.toneRandom=randomSource(seed^0x72eb1a4f);
    this.rhythmRandom=randomSource(seed^0x1d5ef28b);
    this.writingRandom=randomSource(seed^0xa1937c51);
    this.piece=0; this.time=.3;
  }
  pick(a){return a[Math.floor(this.random()*a.length)];}
  draw(at,level,label,items,weights,random=this.random){
    const sum=items.reduce((s,_,i)=>s+(weights?.[i]??1),0);
    const options=items.map((name,i)=>({name,p:(weights?.[i]??1)/sum}));
    let p=random(), chosen=options.findIndex(o=>(p-=o.p)<0);
    if(chosen<0)chosen=items.length-1;
    const d={t:at,level,label,options,chosen};
    this.decisions.push(d);
    return chosen;
  }
  startPiece(){
    this.piece++;
    const t=this.time;
    const other=[5,3,2,2];
    if(this.voice)other[this.voice.style]*=.22;
    const style=this.draw(t,'layer','Sound',palette.map(p=>p.name),other);
    const bank=palette[style];
    const weights=[[5,2,4,3],[8,3,1,1],[5,1,2,5],[1,7,3,3]][style];
    this.groove=grooves[this.draw(t,'pattern','Drum feel',grooves.map(g=>g.name),
      weights.map((w,i)=>grooves[i]===this.groove?w*.2:w),this.rhythmRandom)];
    this.bpm=bank.bpm[this.draw(t,'piece','Tempo',bank.bpm.map(b=>b+' bpm'))];
    this.unit=15/this.bpm;
    this.swing=bank.swing*(.75+.46*this.random());
    const keys=[60,62,63,65,67,68,69,70,71];
    const majorKey=keys[this.draw(t,'piece','Parent scale',keys.map(k=>([63,65,68,70].includes(k)?flat:sharp)[k%12]+' major'))];
    this.root=majorKey>65?majorKey-12:majorKey;
    this.names=[63,65,68,70].includes(majorKey)?flat:sharp;
    this.minor=this.draw(t,'piece','Tonal centre',['Minor','Major'],style===2?[6,1]:style===3?[1,1]:[3,1])===0;
    this.key=this.names[(this.root+(this.minor?9:0))%12];
    // Filter before drawing so the odds displayed by the score are exact.
    const choose=(patches,track,label,pad)=>{
      const options=patches.filter(p=>p.id!==this.voice?.[track]);
      const weights=options.map(p=>p.weights[style]*(p.pairs?.includes(pad)?1.75:1));
      const index=this.draw(t,'layer',label,options.map(p=>p.name),weights,this.toneRandom);
      return options[index].id;
    };
    const options=approaches.filter(a=>a!==this.approach);
    this.approach=options[this.draw(t,'motif','Musical idea',options.map(a=>a.name),null,this.writingRandom)];
    const {id,voices,rhythms,tunes}=this.approach;
    const pad=choose(pads,'pad','Pad tone');
    const pluck=choose(plucks,'pluck','Pluck tone',pad);
    const textures=id==='minimal'?[2]:[0,1,2,3];
    const introWeights=[[5,4,1,1],[2,2,3,2],[1,3,3,2],[1,1,3,5]][style];
    this.voice={style,pad,pluck,
      lead:this.draw(t,'layer','Lead tone',leadNames,[[7,1,2,1],[2,5,2,2],[2,2,7,1],[2,1,2,6]][style]),
      arp:this.draw(t,'pattern','Pluck pattern',arpNames),
      bass:this.pick([[1,2,1,0],[0,2,0,1],[3,1,3,2],[4,2,4,0]][style]),
      intro:textures[this.draw(t,'layer','Opening',textures.map(i=>textureNames[i]),textures.map(i=>introWeights[i]))],
      chord:this.pick([[0,0,2],[1,2,0],[0,2],[3,3,1]][style]),
      snare:this.pick(style===2?[1,1,0]:[0,0,1]),hat:this.pick([0,1,2]),
      air:.8+this.random()*.39
    };
    const chooseIdea=items=>items[Math.floor(this.writingRandom()*items.length)];
    this.attacks=chooseIdea(rhythms);
    this.intervals=chooseIdea(tunes);
    if(id==='clockwork'){
      // Start the rotating pattern at a different accent. Move the notes
      // with their accents, including the interval across the wrap.
      const pivot=Math.floor(this.writingRandom()*5);
      const rotate=(a,period)=>a.map((_,i)=>a[(i+pivot)%5]-a[pivot]+(i+pivot>=5?period:0));
      this.attacks=rotate(this.attacks,10);
      this.intervals=rotate(this.intervals,0);
    }
    this.verseTone=chooseIdea(voices);
    this.verseStretch=chooseIdea(id==='drift'?[1,.75]:id==='minimal'?[1,1,1.25]:[1,1.25,1.5]);
    const formWeights={
      clockwork:[3,3,2,2,5,1],angular:[1,4,2,5,4,1],minimal:[4,3,2,3,5,1],
      intimate:[3,1,4,1,1,6],drift:[4,1,3,1,1,5]
    };
    const f=this.draw(t,'section','Song form',shapeNames,formWeights[id]);
    this.plan=forms[f].map(item=>({name:item.replace(/\d/g,''),bars:parseInt(item.match(/\d+/)[0])}));
    this.index=0;this.bar=0;
    const loops=this.minor?this.approach.minor:this.approach.major;
    const label=l=>[...l].map(c=>this.harmony(+c-1).name).join(' · ');
    this.verse=loops[this.draw(t,'harmony','Opening progression',loops.map(label))];
    // A common tone lets the call survive the change of bass at the
    // chorus. The two harmonies need not have the same root.
    const paletteLoops=this.minor?minorLoops:majorLoops;
    const routes=[...new Set(loops.concat(paletteLoops))].filter(l=>l!==this.verse &&
      [0,2,4].some(d=>triad(+l[0]-1,+this.verse[0]-1+d)));
    this.chorus=routes[this.draw(t,'harmony','Chorus progression',routes.map(label),
      routes.map(l=>(loops.includes(l)?3:1)*(l[0]===this.verse[0]?1:3)))];
    this.lift=this.pick(lifts);this.bridge=this.pick(bridges);
    this.color=this.pick([0,1,1,2,3]);
    this.previous=null;
    const hookBar=this.plan.slice(0,this.plan.findIndex(p=>high(p.name))).reduce((sum,p)=>sum+p.bars,0);
    const hookLag=this.unit*16*hookBar;
    this.shape=this.draw(t+hookLag,'motif','Continuation of the hook',contourNames);
    this.grid=this.draw(t+hookLag,'motif','Phrasing',gridNames);
    // The hook supplies the call. The other sections supply their own
    // continuations and cadences around that call.
    this.hook=this.melody(this.chorus,this.grid,this.shape,72);
    this.song=this.melody(this.verse,this.pick([2,7,5,3,0]),this.pick(contours.map((_,i)=>i)),66,true);
    this.rise=this.melody(this.lift,this.pick([4,5,6]),this.pick([1,3,7]),70,false,true);
    this.middle=this.melody(this.bridge,7,this.pick([0,4,5]),68,true);
    this.outro=this.pick(['echo','hold']);
    this.decorate=randomSource(Math.floor(this.random()*0xffffffff));
    // Keep the principal rhythm recognisable. Vary how the four two-bar
    // phrases leave room for a breath, and connect identical held pitches.
    this.sing(this.hook,false);this.sing(this.song,true);
    this.sing(this.rise,false);this.sing(this.middle,true);
    for(const [line,loop] of [[this.hook,this.chorus],[this.song,this.verse],
      [this.rise,this.lift],[this.middle,this.bridge]]) connectLine(line,loop,this.root);
    this.developCall();
    this.peak=0;
  }

  // Choose the starting degree for the entire figure, including its
  // transposed verse. Leave leaps and reattacks intact. Only the starting
  // pitch is negotiable, so the solver cannot erase the identifying interval.
  developCall(){
    const {id}=this.approach, beats=this.attacks, shape=this.intervals;
    const pitch=d=>this.root+step(d);
    const lengths=beats.map((at,j)=>{
      const room=(beats[j+1]??(at<12?14:21))-at;
      if(id==='angular')return Math.min(room,j===2?2.5:1.45);
      if(id==='minimal')return Math.min(room,j===2?2.1:2.65);
      if(id==='clockwork')return Math.min(room,1.55);
      return Math.min(room,id==='drift'?7:4.5);
    });
    const candidates=seq(23,i=>i-5).filter(d=>triad(+this.verse[0]-1,d) && triad(+this.chorus[0]-1,d));
    const cost=d=>{
      let score=Math.abs(pitch(d)-this.hook[0].pitch)*.55;
      for(const [i,change] of shape.entries()){
        const p=pitch(d+change);
        score+=Math.max(0,62-p,p-82)*4;
        for(const loop of [this.chorus,this.verse]){
          const chord=+loop[Math.floor(beats[i]/16)]-1;
          const clash=[1,5,6,8].includes(mod(step(d+change)-step(chord),12));
          if(!triad(chord,d+change))score+=lengths[i]*(clash?1.1:.21);
        }
      }
      return score;
    };
    const base=candidates.sort((a,b)=>cost(a)-cost(b))[0];
    const cell=beats.map((at,j)=>({start:at,len:lengths[j],degree:base+shape[j],j,signature:true}));
    // Exchange a two-bar opening without touching the answer. Shorten a
    // dissonant passing note when it becomes exposed on a new harmony.
    const place=(line,loop,at,notes,shift,stretch=1)=>{
      const insert=notes.map((n,j)=>{
        const start=at+Math.round(2*stretch*n.start)/2, d=n.degree+shift;
        const ch=+loop[Math.floor(start/16)%4]-1;
        const limit=triad(ch,d)?8:[1,5,6,8].includes(mod(step(d)-step(ch),12))?1.85:3.5;
        const next=notes[j+1];
        const gap=next?at+Math.round(2*stretch*next.start)/2-start:Infinity;
        const len=Math.min(n.len*stretch,limit,16-start%16,gap);
        return {...n,start,degree:d,pitch:pitch(d),len,j};
      });
      const until=Math.max(at+12,insert.at(-1).start+insert.at(-1).len+.5);
      const result=line.filter(n=>n.start<at || n.start>=until);
      const before=result.findLast(n=>n.start<at);
      if(before)before.len=Math.min(before.len,at-before.start);
      result.push(...insert);
      result.sort((a,b)=>a.start-b.start);
      connectLine(result,loop,this.root);
      return result;
    };
    const floor=Math.min(...cell.map(n=>pitch(n.degree)));
    const exit=pitch(cell.at(-1).degree);
    const lower=floor>=72 || floor>=69 && exit>=75?-7:0;
    this.hook=place(this.hook,this.chorus,0,cell,0);
    this.song=place(this.song,this.verse,0,cell,lower,this.verseStretch);
    // The second half of the verse compresses the call. The bridge turns
    // it upside down in a broader rhythm after the first bar has passed.
    // Place the *whole* transformation within reach of both neighbours.
    // Inversion can otherwise put the last note two octaves from its answer.
    const adapt=(notes,line,loop,at,stretch,centre)=>{
      const root=+loop[Math.floor(at/16)%4]-1;
      const before=line.findLast(n=>n.start<at)?.pitch;
      const end=at+Math.max(12,stretch*(notes.at(-1).start+notes.at(-1).len)+.5);
      const after=line.find(n=>n.start>=end)?.pitch;
      const cost=d=>{
        const ps=notes.map(n=>pitch(n.degree+d-base));
        const gap=(a,b)=>b==null?0:Math.max(0,Math.abs(a-b)-5);
        const reach=gap(ps[0],before)+gap(ps.at(-1),after);
        return Math.abs(pitch(d)-centre)+reach*3+Math.max(0,58-Math.min(...ps),Math.max(...ps)-82)*10;
      };
      return seq(22,i=>i-5).filter(d=>triad(root,d)).sort((a,b)=>cost(a)-cost(b))[0]-base;
    };
    const head=cell.slice(0,3);
    this.song=place(this.song,this.verse,64,head,adapt(head,this.song,this.verse,64,1,65));
    this.rise=place(this.rise,this.lift,0,head,adapt(head,this.rise,this.lift,0,1,69));
    const inverted=head.map(n=>({...n,degree:base-(n.degree-base)}));
    this.middle=place(this.middle,this.bridge,16,inverted,adapt(inverted,this.middle,this.bridge,16,1.5,68),1.5);
    this.hook=place(this.hook,this.chorus,64,head,adapt(head,this.hook,this.chorus,64,1,76));
  }

  sing(line,sparse){
    for(let i=0;i<line.length;i++){
      const note=line[i], after=line[i+1];
      if(!after)break;
      const gap=after.start-note.start;
      if(note.j===7)continue;
      if(note.pitch===after.pitch && note.j>0 && gap<=4 && this.decorate()<.65){
        note.len=gap+after.len;
        line.splice(i+1,1);
      }else if(note.j===4 && !sparse && note.len<=3 && gap<=4 && this.decorate()<.46){
        note.len=gap+after.len-.45;
        line.splice(i+1,1);
      }else if(note.j===2 && !sparse && note.len>2){
        note.len-=.72;
      }
      if(note.j===0&&sparse&&note.len>6)note.len-=1.25;
      note.len=Math.min(note.len,9.6);
    }
  }
  harmony(ch){
    const isMinor=[1,2,5].includes(ch);
    return {ch,name:this.names[(this.root+step(ch))%12]+(isMinor?'m':''),num:(this.minor?minor:major)[ch]};
  }
  // Fit repeated two-bar calls to changing chords. Long accents earn the
  // strongest pull to a chord tone. A short unaccented step can pass through.
  melody(loop,grid,shape,centre,sparse=false,climb=false){
    const result=[];
    const candidate=contours[shape];
    const alt=this.pick(contours.filter(a=>a!==candidate));
    const other=this.pick(grids.filter(g=>g!==grids[grid]));
    for(let pair=0;pair<4;pair++){
      const ch=[+loop[(pair%2)*2]-1,+loop[(pair%2)*2+1]-1];
      const pattern=pair===2?alt:candidate;
      const rhythm=pair===2?other:grids[grid];
      const notes=[];
      for(let j=0;j<8;j++){
        if(sparse && (j===1 || j===6 || (pair===2 && j===4)))continue;
        const [start,len]=rhythm[j];
        let end=start+len;
        if(sparse && (j===0||j===5))end=rhythm[j+1][0]+rhythm[j+1][1];
        const length=end-start;
        const target=pattern[j]+(pair===3 && j>4?-1:0);
        notes.push({start,len:length,target,j,ch:ch[start>=16 || start+length*.56>=16?1:0]});
      }
      let best=Infinity, winner;
      for(let attempt=0;attempt<52;attempt++){
        let prev;
        const target=centre+(climb?pair*1.35-2:pair===2?2:pair===3?-1:0);
        const mean=notes.reduce((s,n)=>s+n.target,0)/notes.length;
        const anchor=Math.round((target-this.root)*7/12-mean)+this.pick([-2,-1,0,0,1,2]);
        let cost=0;
        const test=notes.map(({start,len,target:delta,j,ch:root},k)=>{
          let d=anchor+delta;
          if(pair===1||pair===3){
            const template=result.find(q=>q.j===j).degree;
            if(j<4 || this.random()<.28)d=template;
          }
          const strong=len>=4 || start%4===0 || k===notes.length-1;
          if(!triad(root,d) && (strong || this.random()<.34)){
            const choices=[d-1,d+1].filter(q=>triad(root,q));
            const original=degree(root,d);
            if(choices.length && (original===3 || original===5 || this.random()<.72))d=this.pick(choices);
          }
          const diff=degree(root,d),pitch=this.root+step(d);
          if(!triad(root,d))cost+=([3,5].includes(diff)?1.35:.5)*(strong?2:.5);
          cost+=Math.abs(target-pitch)*.18 + Math.max(0,Math.abs(target-pitch)-7)*2;
          if(prev){
            const gap=d-prev.degree, intended=delta-prev.delta;
            cost+=Math.abs(gap-intended)*.7+Math.max(0,Math.abs(gap)-3)*1.7;
            if(!gap && intended)cost+=.8;
          }
          if(pair===3 && j===7 && ![0,2,4,5].includes(mod(d,7)))cost+=2;
          prev={start:start+32*pair,len,pitch,degree:d,delta,j};
          return prev;
        });
        const unique=new Set(test.map(n=>n.pitch)).size;
        if(unique<4)cost+=2*(4-unique);
        if(cost<best){best=cost;winner=test;}
      }
      result.push(...winner);
    }
    return result;
  }
  // Closest inversion of an open chord, avoiding a stack of low thirds.
  voices(root,held){
    const pitches=seq(36,i=>i-12).filter(d=>triad(root,d)).map(d=>this.root+step(d));
    const near=this.previous||[50,56,61,67];
    const options=[];
    for(let i=0;i<pitches.length-4;i++){
      for(const jumps of [[0,1,2,3],[0,2,3,4],[0,1,3,5]]){
        const v=jumps.map(j=>pitches[i+j]);
        if(v[0]<45||v[3]>74||v[3]<60)continue;
        const score=v.reduce((s,p,k)=>s+Math.abs(p-near[k])+.42*Math.abs(p-[50,56,61,67][k]),0);
        const crowd=v.reduce((sum,p)=>sum+(held.some(n=>Math.abs(n.pitch-p)===1)?8:
          held.some(n=>n.pitch===p)?1.6:0),0);
        options.push({v,score:score+crowd+this.random()*3+(v[1]<54 && v[1]-v[0]<5?5:0)});
      }
    }
    this.previous=options.sort((a,b)=>a.score-b.score)[0].v;
    return this.previous;
  }
  // Keep the tune but give the last return its own bass route. Test a
  // relative chord a third away, preserving both common tones. A held
  // fourth or a minor ninth against the new bass disqualifies the change.
  substitute(k,original,previous,line){
    const start=(this.bar%8)*16+k;
    const mel=line.filter(n=>n.start<start+16 && n.start+n.len>start);
    const choices=[original], weights=[1];
    for(const d of [-2,2]){
      const root=mod(original+d,7);
      if(root===6 || root===previous)continue;
      let fit=0;
      for(const n of mel){
        const time=Math.min(start+16,n.start+n.len)-Math.max(start,n.start);
        const interval=mod(step(n.degree)-step(root),12);
        if(time>2 && [1,5,6,8].includes(interval)){fit=-100;break;}
        fit+=time*(triad(root,n.degree)?1:-.67);
      }
      if(fit>2){choices.push(root);weights.push(1+fit*.19);}
    }
    if(choices.length<2)return original;
    const names=choices.map((n,i)=>(i?'Move to ':'Keep ')+this.harmony(n).name);
    return choices[this.draw(this.time+k*this.unit,'harmony','Under the same melody',names,weights)];
  }
  agrees(root,k,line){
    const start=(this.bar%8)*16+k;
    return line.every(n=>{
      const time=Math.min(start+16,n.start+n.len)-Math.max(start,n.start);
      return time<=2 || ![1,5,6,8].includes(mod(step(n.degree)-step(root),12));
    });
  }
  next(){
    this.decisions=[];
    if(!this.plan || this.index===this.plan.length)this.startPiece();
    const {name:s,bars}=this.plan[this.index];
    const next=this.plan[this.index+1]?.name;
    const start=this.time, u=this.unit, end=start+64*u;
    const progression=name=>high(name)?this.chorus:name==='lift'?this.lift:
      name==='bridge'||name==='break'?this.bridge:this.verse;
    const loop=progression(s);
    const groove=this.groove;
    const {id}=this.approach;
    const minimal=id==='minimal', mechanical=id==='clockwork', angular=id==='angular';
    const gentle=id==='intimate'||id==='drift';
    const first=this.bar===0,last=this.bar+4===bars;
    const repeat=this.plan.slice(0,this.index).some(p=>p.name===s);
    const loud=high(s), soft=quiet(s), style=this.voice.style;
    const head=s==='intro', tail=s==='outro', rise=s==='lift', chopped=s==='drop'||s==='refrain';
    const finale=s==='finale';
    const lastHook=finale&&this.bar>=bars-8;
    const gathering=finale&&!lastHook;
    const thinBar=finale&&first;
    const energy=energies[s]-(s==='verse'&&!repeat?.09:gathering?.18:0)-(loud && (minimal||gentle)?.1:0);
    const texture=this.voice.intro;
    const bassReply=head && texture>=2;
    const drums=loud||s==='verse'||rise||head&&texture===3||s==='bridge'&&!first;
    const bass=drums||head&&texture===2||s==='break'&&!first;
    const half=soft || s==='verse'&&!repeat&&first&&style!==1;
    // Leave a hole precisely where the third attack should have landed.
    const interrupt=last && !loud && high(next) && (rise || s==='verse' || s==='break' || s==='bridge');
    const rift=interrupt && (minimal || angular || id==='intimate');
    const wait=last && (rise || high(next) && !loud || loud && quiet(next));
    const cut=tail?57:rift?48+this.attacks[2]:wait?[58,60,62][this.draw(start+48*u,'section','Last bar',
      ['A beat and a half of space','Leave the last beat open','A short breath before the change'],[1,2,1])]:64;
    const flourish=last && (loud||rise||next==='lift'||head);
    const time=step=>start+u*step;
    const events=[];
    const note=(track,k,len,pitch,dyn,params={})=>{
      if(k>=cut || len<=0)return;
      const shift=k%2===1?this.swing:0;
      const dur=Math.min(len,cut-k-shift)*u;
      if(dur<.012)return;
      const ev={type:'note',track,pitch,t:time(k+shift),dur,dyn:clamp(dyn,.01,1),bpm:this.bpm,style,...params};
      if(track==='pad'||track==='pluck')ev.patch=this.voice[track];
      events.push(ev);
    };
    const fact=(k,level,label,value)=>this.draw(time(k),level,label,[value]);
    const full=lastHook||s==='chorus'&&repeat;
    let arpMode=(head||tail)?0:chopped?2:rise?0:soft?1:loud?this.pick([0,1,2]):first?1:0;
    if(s==='break' && first)arpMode=2;
    const bassLine=style===3&&!loud?4:half?1:this.voice.bass;
    const openingVerse=s==='verse'&&first&&!repeat;
    const turning=s==='verse'&&first&&repeat;
    const passage=thinBar||turning;
    const heavy=(angular || mechanical) && loud || minimal && chopped;
    const stutter=chopped||loud&&(style===1||style===3);
    const liftGap=rise&&last&&this.voice.arp%2===0;
    const fill=(flourish || gathering&&this.bar===4) && drums && !rift && !minimal && !gentle;
    const response=loud&&!chopped && !minimal && !(gentle && first)?this.draw(time(16),'motif','Answer to the hook',
      ['An echo on the high keys','A low synth reply','Let the lead ring out'],full?[4,4,1]:[3,2,3]):2;
    const arch=heavy?this.draw(time(liftGap?32:8),'layer','Bass filter',
      ['Long open sweeps','Pulses between kicks','A clipped bass figure'],chopped?[1,3,5]:loud?[3,5,2]:[5,3,1]):0;
    const breakBeat=drums && !head && !half && !rise?this.draw(time(40),'pattern','Turnaround',
      ['Stay on the beat','A double kick','Leave a gap for the snare'],loud?[6,3,1]:[4,3,2]):0;
    if(interrupt)fact(48,'motif','Missing note','The call breaks off before its third note');
    if(first && !head){
      const parts={verse:repeat?'The verse returns with a busier rhythm':'The lead answers the opening figure',
        lift:'The chords climb towards the hook', chorus:repeat?'The hook returns with a new answer':'The complete call returns on the lead',
        refrain:'The hook breaks into short echoes',drop:'The bass comes forward under a chopped lead',
        break:'The kick drops out',bridge:'A new chord sequence opens up space',finale:'The hook returns over a quieter downbeat',
        outro:'The opening pluck plays us out'};
      fact(0,'section','Arrangement',parts[s]);
    }
    if(lastHook&&this.bar===bars-8)fact(4,'section','Last eight bars',minimal?'The first figure returns above the beat':'The tune finds its last answer');
    // One sustained chord and one moving part at most. The first two
    // bars establish a texture. Change hands with the answering phrase.
    const backing=seq(4,b=>orchestration(id,{
      b,head,tail,rise,loud,first,full,chopped,soft,texture,style,turning,outro:this.outro,
      silent:rift && b===3
    }));
    const entry=key=>backing.findIndex(b=>b[key]);
    if(entry('second')>=0)fact(entry('second')*16,'layer','Bass colour','A detuned bass opens above the sub');
    if(entry('pulses')>=0)fact(entry('pulses')*16,'pattern','Sixteenths','The upper voices trade accents across the stereo field');
    if(entry('wide')>=0)fact(entry('wide')*16,'layer','Upper register',stutter?'The chord swells between the kicks':'Sustained saw waves widen the chord');
    if(bassReply)fact(16,'motif','Bass reply','The bass takes the opening rhythm');
    else if(bass)fact(liftGap?32:0,'pattern','Bass rhythm',
      minimal?'The bass repeats the three accents':mechanical?'Five accents cross the bar line':
      gentle?'Long notes support the tune':groove.bass && !half?'The bass answers the kick in the second bar':bassNames[bassLine]);
    if(!head && (entry('short')>=0 || entry('bed')>=0))fact(16,'layer','Chords',
      entry('short')>=0?'Short chords mark the rhythm':'The pad moves to the nearest inversion');
    const turn=lastHook?(last?'resolve':'soar'):gathering?'space':
      s==='drop'?null:chopped?(first?'space':'fall'):repeat&&s==='verse'?(first?'fall':'rise'):
      repeat&&s==='chorus'?(first?'rise':'space'):rise&&last?'rise':null;
    const answerName={rise:'The answer climbs',soar:'The answer climbs to the highest note yet',fall:'The answer falls',space:'A longer note opens a space',resolve:'The last answer settles towards home'};
    if(!head && !tail)fact(32,'motif','Melodic reply',answerName[turn]??(s==='drop'?'The call shrinks to a riff on every chord':rise?'The phrase rises':first?'The opening rhythm gets a different ending':'The melody turns back to the first phrase'));
    const barTimes=seq(5,k=>time(16*k)),beatTimes=seq(17,k=>time(4*k));
    const rest=s==='break' || s==='bridge';
    const phrase=rise?this.rise:rest?this.middle:loud?this.hook:this.song;
    const offset=this.bar%8*16;
    let line=head||tail?[]:phrase.filter(n=>{
      const k=n.start-offset;
      return k>=0 && k<cut && !(rest && first && (k<16||k>55)) &&
        !(openingVerse && !n.signature && n.j===3 && k<24) && !(rise && last && k>=56);
    });
    const nextRoot=+(last?progression(next):loop)[0]-1;
    if(s==='drop')line=dropRiff(this.hook,this.attacks,loop,this.root,offset,this.bar/4,this.peak||Math.max(...this.hook.map(n=>n.degree))).filter(n=>n.start-offset<cut);
    // Choose the finale's new chords from the written answer. A higher
    // reply must then agree with them.
    const written=turn==='soar'?varyAnswer(line,offset,loop,this.root,'rise',this.minor?5:0,nextRoot):null;
    if(turn)line=varyAnswer(line,offset,loop,this.root,turn,this.minor?5:0,nextRoot,this.peak);
    if(interrupt){
      line=line.filter(n=>n.start<offset+48).map(n=>({...n,len:Math.min(n.len,offset+48-n.start)}));
      const pair=quote(this.hook,+loop[3]-1,this.root,69,2);
      for(const [j,n] of pair.entries()){
        const start=offset+48+this.attacks[j];
        line.push({start,len:Math.min(2,this.attacks[j+1]-this.attacks[j]),degree:n.degree,pitch:n.pitch,j,signature:true});
      }
    }
    const chords=[];
    const addColor=(root,chord,held,voicing)=>{
      if(this.color===0 || root===2 || (style===2 && !soft))return [];
      const prefer7=this.color===2 && root!==4 || root===5&&this.color===1;
      for (const seventh of [prefer7,!prefer7]) {
        const d=seventh?root+6:root+1;
        const options=seq(5,i=>this.root+step(d)+12*(i-2)).filter(p=>p>=56 && p<=77 &&
          held.every(n=>![1,11].includes(mod(n.pitch-p,12))) &&
          voicing.every(v=>Math.abs(p-v)>1 && p-v!==13));
        if(!options.length)continue;
        chord.name+=seventh?([0,3].includes(root)?'maj7':'7'):'add9';
        return [closest(options,65)];
      }
      return [];
    };
    for(let b=0;b<4;b++){
      const k=16*b;
      const {wide,short,pulses,keys,bed,second}=backing[b];
      const bare=rift && b===3;
      const accents=rotatingAccents(this.bar*16+k,this.attacks);
      let root=+loop[b]-1;
      if(tail&&b===3)root=this.minor?5:0;
      if(lastHook && (b===1||b===2||b===3&&last)){
        const chosen=this.substitute(k,root,chords[b-1].ch,written||line);
        if(!written || chosen===root || this.agrees(chosen,k,line))root=chosen;
      }
      const ch=this.harmony(root);
      ch.t=time(k);chords.push(ch);
      const held=line.filter(n=>Math.min(n.start+n.len-offset,k+16)-Math.max(n.start-offset,k)>=3);
      const v=this.voices(root,held);
      // Keep the first bass beneath the changed upper voices when the
      // chord shares it. Avoid doubling a pedal with a second moving bass.
      const pedal=(minimal || id==='drift') && b>0 && b<3 && bass && !head && !rise && !lastHook &&
        chords[0].ch!==root && chords[b-1].bass===chords[0].bass && triad(root,chords[0].ch);
      const bassPitch=pedal?chords[0].bass:mod(this.root+step(root)-28,12)+28;
      const color=bed && !short && !pulses && (!loud || b%2) && !(tail&&b===3)?addColor(root,ch,held,v):[];
      // The bass already owns the root. Keep the third and fifth,
      // leaving an opening for the lead and its octave.
      const pc=p=>mod(p-this.root-step(root),12);
      const clear=p=>!held.some(n=>Math.abs(n.pitch-p)<=1);
      const inner=[];
      for (const p of v) {
        if (bass && !pc(p))continue;
        const i=inner.findIndex(q=>pc(q)===pc(p));
        if (i<0)inner.push(p);
        else if(clear(p) && (!clear(inner[i]) || inner[i]<54))inner[i]=p;
      }
      const chordNotes=inner.map(p=>!clear(p) && p>=65?p-12:p);
      const open=passage&&b<2?.46+.23*b:rise?(this.bar+b+1)/bars:tail?1-b*.25:head?.65+b*.1:1;
      const bright=this.voice.air*open*(openingVerse?.65:style===2?.85:1);
      if(k===32 && !tail)fact(k,'harmony','Third chord',ch.name);
      if(pedal){
        ch.name+='/'+this.names[bassPitch%12];
        fact(k,'harmony','Pedal tone','The upper voices change above a held bass');
      }
      if(bare){ch.bass=bassPitch;continue;}
      if(bed){
        const level=(loud?short?.63:.81:head?.46:soft?.65:rise?.69:openingVerse?.34:.51);
        const pitches=(short || pulses ? v.filter(p=>p<60).slice(0,2):bass?chordNotes:v).concat(color);
        for(const [j,p] of pitches.entries()){
          note('pad',k,15.85,p,level*(color.includes(p)?.56:j===3?.88:1),{bright:bright*(loud?1.1:soft?.6:.85),pan:(j%2?1:-1)*.12});
        }
      }
      if(second){
        const weight=loud?(chopped?1:gathering?.58:wide?.78:.9):.46;
        const sweep=bright*(chopped?1.49:loud?1.2:.67);
        const slide=b?mod(bassPitch-chords[b-1].bass+6,12)-6:0;
        const shapes=angular?this.attacks.slice(0,3).map((a,i)=>[a,Math.min(2.7,this.attacks[i+1]-a-.18)]):arch===2 ? (b%2?[[0,5.4],[6,4.7],[12,3.5]]:[[0,3.4],[4,6.8],[11.5,3.8]]) : [[0,15.84]];
        for(const [pos,len] of shapes){
          note('reese',k+pos,len,bassPitch,weight,{bright:sweep,slide:pos===0?slide:0,arch});
        }
      }
      ch.bass=bassPitch;
      if(wide){
        const tones=chordNotes.map(p=>p<56 && clear(p+12)?p+12:p);
        for(const [j,p] of tones.entries()){
          const level=(full?.82:.73)*(clear(p)?1:.68);
          const spans=stutter?[[0,6.7],[8,3.15],[11,4.68]]:[[0,15.85]];
          for(const [pos,len] of spans)note('bloom',k+pos,len,p,level,{bright:bright*(full?1.3:1)});
        }
      }
      if(pulses){
        const top=v[3],inner=v[2];
        const pattern=gates[this.voice.arp%3];
        for(const [idx,base] of [inner,top].entries()){
          const p=base<64 && clear(base+12)?base+12:base;
          if(!clear(p) && idx)continue;
          const gate=seq(16,i=>{
            const step=mechanical?(accents.includes((i+(idx?0:1))%16)?1:.075):pattern[(i+(idx?0:3))%pattern.length];
            return line.some(n=>n.start-offset===k+i)?step*.28:step;
          });
          note('pulse',k,15.82,p,(loud?.83:rise?.68:.49)*(idx?1:.74),
            {bright:bright*(rise?1:.88),pan:idx?-.57:.57,gate});
        }
      }
      if(short){
        const strokes=mechanical?accents.map(i=>[i,.86]):minimal||angular?
          this.attacks.slice(0,3).map(i=>[i,.8]):[
          [[0,5],[6,4],[12,3]],[[2,1.75],[6,1.75],[10,1.8],[14,1.9]],
          [[0,2.7],[3,2.6],[6,5.5],[12,3.6]],[[0,1.6],[3,2],[7,1.1],[10,1.6],[14,1.4]]
        ][this.voice.chord];
        for(const [pos,len] of strokes){
          if(line.some(n=>n.start-offset===k+pos) && pos!==0)continue;
          for(const p of chordNotes){
            const pitch=wide && p>=60 && p-12>=48?p-12:p;
            note('chords',k+pos,len,pitch,(loud?.84:.59)*(pos%2?.85:1),{bright});
          }
        }
      }
      if(keys){
        const indices=arpPaths[this.voice.arp];
        // Introduce the hook before the singer enters. Bring it back on
        // the same instrument just before the final home chord.
        const preview=head&&(b===0||b===2) || tail&&b===2;
        const cell=preview?quote(this.hook,root,this.root,tail?69:b===0?72:75,3):[];
        if(preview){
          for(const [i,{pitch,at}] of cell.entries()){
            const room=(cell[i+1]?.at??16)-at;
            note('pluck',k+at,Math.min(room-.2,2.9),pitch,[.91,.74,1][i]*(tail?.79:1),
              {pan:[-.25,.21,-.12][i],bright});
          }
          if (tail||b===0) this.decisions.push({t:time(k),level:'motif',label:'Three notes of the hook',
            chosen:0,options:[{name:head?'The pluck previews the chorus':'The opening figure returns',p:1}]});
        }
        const options=seq(27,i=>i-5).filter(d=>triad(root,d)).map(d=>this.root+step(d)).filter(p=>p>=62 && p<=86);
        const tones=options.slice(0,4);
        const steps=style===2 || rise&&b>1 ? 16:8;
        // The space after the pluck belongs to the call.
        if(!preview)for(let j=0;j<steps;j++){
          const g=j*16/steps;
          if(steps===8 && style===0 && (this.voice.arp%3===1?g===2||g===10:this.voice.arp%3===2?g===6:g===12))continue;
          if(steps===8 && style===3 && g%6===4)continue;
          if(arpMode===1 && (g%4===0 || b%2===1 && g<8))continue;
          if(tail&&b===3 || head&&b===3&&g>10)continue;
          const p=tones[indices[j%8]]+(style===0 && this.voice.arp%2 && tones[3]<75?12:0);
          const gain=(head?.99:tail?.78:loud?.46:soft?.68:rise?.6:.52)*(j%3===0?1:.79)*(.94+.1*this.random());
          const under=line.find(n=>n.start-offset<=k+g && n.start+n.len-offset>k+g);
          if(under && (under.start-offset===k+g || Math.abs(under.pitch-p)<=1))continue;
          if(steps===16 && under && g%2 && style!==2)continue;
          note('pluck',k+g,steps===8?1.6:1.1,p,gain*(under?.8:preview?.73:1),{pan:[-.38,.52,.18,-.54,.22,-.24,.44,-.21][j%8],bright});
        }
      }
      if((head?bassReply && (b===1 || !minimal && b===3):bass) && !(rise&&last&&b===3) && !(liftGap&&b<2)){
        let bassNotes=bassLines[bassLine];
        if((half || passage&&b<2) && style!==3)bassNotes=b%2?[[0,11],[12,3.7]]:[[0,13.8]];
        else if(groove.bass && b%2)bassNotes=groove.bass;
        else if(loud&&style===0&&bassLine===1&&(b%2||chopped))bassNotes=bassLines[2];
        if(head && b===1 || minimal && !chopped || angular && !b){
          bassNotes=this.attacks.slice(0,3).map((a,i)=>[a-this.attacks[0],Math.min(2.7,this.attacks[i+1]-a-.2),i===1?12:0]);
        }else if(mechanical){
          bassNotes=accents.map((pos,i)=>[pos,Math.min(1.75,(accents[i+1]??16)-pos-.15),i%3===1?12:0]);
        }else if(gentle)bassNotes=id==='drift'||!loud?[[0,14.6]]:[[0,6.7],[8,5.5]];
        for(const [pos,len,extra=0] of bassNotes){
          if(fill && b===3 && pos>=12)continue;
          const walk=!mechanical && b===3&&pos>=14&&!extra && this.random()<.52;
          const diff=mod(nextRoot-root+3,7)-3;
          const p=walk && Math.abs(diff)>=2?bassPitch+step(root+diff-Math.sign(diff))-step(root):bassPitch+extra;
          note('bass',k+pos,len,p,(half?.84:.98)*(extra?.78:1),{bright:(half?.44:rise?.75:1)*bright,oct:!!extra});
        }
      }
      const hit=(track,pos,pitch,dyn,len=.85,params={})=>{
        // A slightly late backbeat behind a locked kick. Hats alternate
        // sides of the grid. All offsets belong to the stream seed.
        const dt=track==='kick'?0:track==='clap'||track==='snap'?.045:.013;
        const jitter=track==='kick'?0:(this.decorate()-.5)*.043;
        const tick=Math.max(0,k+pos+dt+jitter+(pos%2?this.swing:0));
        note(track,tick,len,pitch,dyn,params);
      };
      if(drums && (!head || b>=2 && !minimal) && !(gentle && !loud && first && b<2)){
        const sparse=half || openingVerse || gentle || minimal;
        let kick=groove.kick[b%2].slice();
        if(sparse && !loud && !b)kick=kick.slice(0,2);
        if(rise && !last)kick=[0,8];
        if(passage&&b===0)kick=thinBar?[0]:[0,10];
        if(passage&&b===1)kick=[0,6,8,12];
        if(rise && b===3&&last)kick=[0,4];
        if(liftGap&&b<2)kick=[];
        if(b===2&&breakBeat===1 && !kick.includes(14))kick.push(14);
        if(b===2&&breakBeat===2)kick=kick.filter(pos=>pos<11);
        for(const pos of kick)hit('kick',pos,16,head?.64:half?.81:pos%4?.7:loud?1:.91,1.8,{pump:half?.65:loud?1:.89});
        if((!head || b>1) && !((openingVerse||passage)&&b===0))for(const pos of groove.back){
          if(fill&&b===3 && pos===12)continue;
          if((half||openingVerse||liftGap&&b<2) && style!==3)hit('snap',pos,20,.76,1.3);
          else hit('clap',pos,20,(loud?.96:.78)*(pos===4?.94:1),1.8,{kit:this.voice.snare});
        }
        if(b%2 && style===3)hit('snap',15,20,.42,.6);
        if((!half || b>0)&&(!openingVerse||b>=2)&&(!passage||b>0)){
          for(let pos=0;pos<16;pos++){
            const accent=mechanical?accents.includes(pos):groove.hats.includes(pos);
            if(!accent && (pos%4 || sparse || !loud && b%2===0) || fill&&b===3&&pos>=12)continue;
            const openHat=accent && !sparse && !rise && (pos>=14 || loud && pos===6 && b%2);
            hit(openHat?'open':'hat',pos,24,(accent?.78:.39)*(half?.69:1)*(.88+this.rhythmRandom()*.12),openHat?1.45:.55,{pan:accent?.22:-.17,kit:this.voice.hat,tune:this.decorate()*1.4-.7});
          }
          if(!sparse && (full||chopped||style===3||rise && b>1 || loud) && b%2 && !(fill&&b===3)){
            for(let pos=1;pos<16;pos+=2)if(!groove.hats.includes(pos) && (pos%4===3 || this.rhythmRandom()<.28))
              hit('shaker',pos,27,pos%4===3?.62:.36,.58,{pan:-.45});
          }
        }
        if(fill&&b===3){
          const variant=this.draw(time(k+8),'pattern','Drum fill',['A pair of claps','A rising snare roll','A low tom answer'],rise?[1,6,1]:[3,1,3]);
          const hits=variant===1?[6,8,9,10,11,12,13,14,15]:variant===2?[8,11,12,14]:[10,12,15];
          for(const pos of hits){
            hit(variant===2?'tom':'clap',pos,variant===2?18:20,.35+.52*(pos-5)/10,1,{kit:this.voice.snare,tune:variant===2?(12-pos)*.9:variant===1?(pos-7)*.55:0,pan:(pos-10)*.08});
          }
        }
      }
    }
    for (const start of [0,32]) {
      const group=line.filter(n=>n.start-offset>=start && n.start-offset<start+32);
      if (!group.length)continue;
      const turn=group.filter(n=>n.signature || !chopped || n.j!==1 && n.j!==5);
      if (!turn.length)continue;
      const end=Math.min(cut,start+32);
      const last=turn.at(-1);
      const syllables=turn.map(n=>({
        pitch:n.pitch,at:(n.start-offset)/4,length:Math.min(n.len,end+offset-n.start)/4,
        lean:!triad(chords[Math.floor((n.start-offset)/16)].ch,n.degree),
      }));
      const {focus,arc}=phraseShape(syllables,rise?'terrace':start && gentle?'sigh':this.approach.shape);
      let lastNote=null;
      for(const n of group){
        const k=n.start-offset, p=n.pitch;
        const feel=(this.decorate()-.39)*(loud?.071:.105);
        const j=turn.indexOf(n);
        if(j<0)continue;
        const peak=j===focus, ending=n===last;
        const accent=peak || n.len>=4 || !j;
        const stress=arc((k+Math.min(1,n.len/2))/4);
        const level=(.84+.19*stress)*(peak?1.08:ending?.94:accent?1:.81);
        const bright=(loud?1.07:rise?.9:rest?.64:.79)*(.81+.34*stress);
        const glide=lastNote && n.start-lastNote.start-lastNote.len<=1.1?
          clamp(lastNote.pitch-p,-5,5):accent?-.85:-.2;
        if(chopped){
          const split=!n.signature && n.len>=4;
          if(split&&!first)note('halo',k+.07,n.len-.1,p<74?p+12:p,.5*level,{glide:-.2});
          note('chop',k,split?1.62:Math.min(2.7,n.len*.78),p,level,
            {glide,form:n.j%3,primary:true,bright,ending:ending&&!split});
          if(split)note('chop',k+2,1.44,p,.72*level,{glide:-.4,form:n.j%3,primary:true,bright:bright*.8,ending});
        }else{
          const timbre=rest?4:gathering?2:s==='verse'?this.verseTone:rise?[0,2,1,2][style]:this.voice.lead;
          const onset=Math.max(0,k+feel+(k%2?this.swing:0)+(peak&&k%4?.09:0));
          const gain=(loud?.98:rest?.78:openingVerse?.82:.9)*level*(.96+.07*this.decorate());
          const joined=!ending && n.start+n.len>=turn[j+1].start;
          // Shape the release with respect to the next onset. A repeated
          // syllable needs a fresh attack, a step can stay connected.
          const space=ending?.52:joined && turn[j+1].pitch===p?.46:accent?.18:.28;
          const untilNext=(turn[j+1]?.start??Infinity)-offset-onset;
          const duration=Math.min(Math.max(.65,k+n.len-onset-space),untilNext-.14);
          note('lead',onset,duration,p,gain,
            {bright,glide,timbre,form:(n.j+this.index)%3,primary:true,accent,ending,stress});
          // One partner at a time. An exposed call, a duet on the
          // answer, and space above the tune for the final descant.
          const room=(!lastHook || k%32<16) && !minimal && !angular && !(gentle && first);
          if(room && (full||loud&&!first) && k%32>=12 && accent && n.len>=2){
            // Voice the duet under the melody. At a change of chord use
            // a common tone if possible, otherwise release the harmony.
            const bar=Math.floor(k/16), boundary=16*(bar+1);
            const choices=[2,3,4,5,7].map(d=>n.degree-d).filter(d=>triad(chords[bar].ch,d));
            const common=choices.filter(d=>boundary>=k+n.len || bar===3 || triad(chords[bar+1].ch,d));
            const lower=closest(common.length?common:choices,n.degree-2);
            const length=common.length?duration:Math.min(duration,boundary-onset);
            note('harmony',onset+.07,length-.09,this.root+step(lower),.66*level,
              {timbre,bright:.82,glide:glide*.25,pan:-.32});
          }else if(room && (loud||rise&&last||rest) && p<74 && n.len>=3.6 && (peak||ending)){
            note('halo',onset+.1,duration-.1,p+12,(full?.65:loud?.55:rest?.45:.36)*level,
              {bright,glide:glide*.3,pan:.1});
          }else if(room && loud && !gathering && (peak || full && n.len>=3) &&
              !events.some(e=>e.pitch===p-12 && e.t<=time(k)+.02 && e.t+e.dur>time(k)))
            note('double',onset,duration-.08,p-12,.76*level,{bright:.88,glide:glide*.6,pan:.17});
        }
        lastNote=n;
      }
      if (response===2)continue;
      // Echo the hook once the lead has landed. Fit two or three notes
      // into its release, respecting the space before a section change.
      const landing=last.start-offset;
      const enter=Math.max(landing+2,Math.min(landing+Math.ceil(last.len*.7),end-5));
      if(end-enter<3)continue;
      const root=chords[Math.floor(enter/16)].ch;
      const highKeys=response===0;
      const cell=quote(this.hook,root,this.root,highKeys?80:65,end-enter>=4.5?3:2);
      for(const [j,n] of cell.entries()){
        const lag=Math.round(n.at/cell.at(-1).at*(end-enter-1.5)*2)/2;
        const pos=enter+(j===1 && cell.length===3?clamp(lag,1.5,end-enter-3):lag);
        const dyn=(highKeys?.75:.63)*(j===1?.83:1);
        if(highKeys)note('spark',pos,1.12,n.pitch,dyn,{pan:j===1?.33:-.48,bright:1.16});
        else note('chop',pos,1.12,n.pitch,dyn,{pan:.33,glide:-.4,form:2});
      }
    }
    // The effects are tied to actual section boundaries, including a
    // short cut before the downbeat. No riser runs across a piece change.
    if(lastHook && !minimal && !angular){
      // Instead of doubling every syllable, let a high, slower line
      // move in the gaps. Prefer contrary motion at each chord change.
      let prev=this.descant??79;
      for(const b of [1,3]){
        const k=b*16;
        const root=chords[b].ch;
        const start=(this.bar%8)*16+k;
        const melody=line.filter(n=>n.start+n.len>start&&n.start<start+16);
        const low=melody[0]?.pitch||70, high=melody.at(-1)?.pitch||72;
        const options=seq(21,i=>i).filter(d=>triad(root,d)).map(d=>this.root+step(d)).filter(p=>p>=74&&p<=86);
        const target=clamp(prev+(high>=low?-3:3),76,84);
        const safe=options.filter(p=>melody.every(n=>n.len<3||
          (Math.abs(p-n.pitch)>=3 && ![1,11].includes(mod(p-n.pitch,12)))));
        if(!safe.length)continue;
        const p=closest(safe,target);
        note('descant',k+2,10,p,.66,{glide:clamp(prev-p,-3,3),pan:.28,bright:1.15});
        prev=p;
      }
      this.descant=prev;
    }else this.descant=null;
    const previous=this.plan[this.index-1]?.name;
    if(!minimal && id!=='intimate' && ((first && loud && !high(previous)) || (lastHook && this.bar===8))){
      if(!chopped || full)note('crash',0,13,88,full?.86:.67);
      if(chopped || full || previous==='lift')note('impact',0,8,14,full?.95:.82);
    }
    if(first && soft && high(previous))note('wash',0,16,90,.56);
    if(gathering&&this.bar===4)note('rise',40,24,86,.86);
    if(last && !loud && !rift && !minimal && id!=='intimate' && (high(next)||next==='lift'||head||rise)){
      const len=rise?30:high(next)?16:8;
      note('rise',cut-len,len,86,high(next)?.92:.51);
      if(high(next)){
        const dest=+this.chorus[0]-1;
        const p=this.root+step(dest)+12;
        for(const pitch of [p,p+7]){
          if(line.some(n=>n.start+n.len-offset>cut-7.5 && [1,11].includes(mod(n.pitch-pitch,12))))continue;
          note('reverse',cut-7.5,7.45,pitch,pitch===p?.81:.53);
        }
      }
    }
    if(tail){
      const home=this.root+(this.minor?-3:0);
      for(const p of [home,home+7,home+12])note('pluck',48,2,p,.48,{bright:.72});
    }
    if(!head && !tail)for(const n of line)this.peak=Math.max(this.peak,n.degree);
    // Hold the verse back so the chorus has somewhere to go. A lift grows
    // through its last bars, and a later verse returns a little stronger.
    const depth=(depths[s]||0)*(repeat?.8:1);
    if(depth)for(const e of events){
      const share=(steppedBack[e.track]||0)*(rise?1-(this.bar*16+(e.t-start)/u)/(bars*16):1);
      if(share)e.dyn=clamp(e.dyn*(1-depth*share),.01,1);
    }
    events.sort((a,b)=>a.t-b.t);
    const info={piece:this.piece,t0:start,t1:end,key:this.key,mode:this.minor?'aeolian':'ionian',
      section:s,secIdx:this.index,sectionBar:this.bar,sectionBars:bars,
      form:this.plan.map(p=>p.name),lengths:this.plan.map(p=>p.bars),
      beatTimes,barTimes,bpm:this.bpm,meter:'4/4',beats:4,chords,energy,
      layers:[...new Set(events.map(e=>e.track))].map(track=>({role:'mel',track,enter:start,exit:end})),
      intensity:seq(17,i=>clamp(energy+(rise?.29*(i/16-.4):tail?-.23*i/16:head?.14*i/16:0)+(i%4===0?.045:-.026)-(4*i>cut?.32:0)-(passage&&i<4?.22:0),.08,1)),
      electronic:true,identity:id,voices:{pad:this.voice.pad,pluck:this.voice.pluck,lead:this.voice.lead}};
    this.time=end;this.bar+=4;
    if(last){this.index++;this.bar=0;}
    return {info,events,decisions:this.decisions};
  }
}
