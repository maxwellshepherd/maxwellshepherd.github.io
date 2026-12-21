// Parts are solved across a phrase. A small cost on each possible note or
// voicing lets a player prepare the next change instead of jumping at it.
const pc = p => (p % 12 + 12) % 12;
const distance = (a, b) => Math.min(pc(a - b), pc(b - a));
const range = (lo, hi) => Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => lo + i);
const byCost = (a, b) => a.cost - b.cost;

// A singer can take the last eighth of a long note to walk into the
// cadence. Only bridge a third, or turn back into a repeated pitch. Leave
// actual leaps, written rests and an existing appoggiatura intact.
export function approachCadence(line, spans, E, scale) {
  if (line.length<3) return;
  const [end,until,target]=line.at(-1), prev=line.at(-2);
  if ((until-end)*E<2.8 || (end-prev[0])*E<2.9 || Math.abs(prev[1]-end)>.001) return;
  const t=end-1/E;
  const chord=spans.find(([a,b])=>a<=t && t<b)?.[2];
  if (!chord || chord.strict) return;
  const step=range(target-2,target+2).filter(p=>p!==target && p!==prev[2] &&
    Math.abs(p-prev[2])<=2 && p>=55 && p<=86 && scale(chord).includes(pc(p)) &&
    distance(p,chord.bass)!==1);
  if (!step.length) return;
  const p=step.find(p=>p>target)??step[0];
  prev[1]=t;
  line.splice(-1,0,[t,end,p,prev[3],false]);
}

// Let a finished line lean. A long note on the beat can arrive through the
// step above it, and a third can be walked. Spend these sparingly: one
// accented dissonance to a phrase, on its most exposed long note.
export function ornamentLine(line,spans,{E,beats,scale,rand,limit=86}) {
  const beat=E/beats;
  const chordAt=t=>spans.find(([a,b])=>a<=t+1e-6 && t<b-1e-6)?.[2];
  const above=(p,ch)=>[p+1,p+2].find(q=>scale(ch).includes(pc(q)));
  const grid=x=>Math.abs(x*E-Math.round(x*E))<.001;
  let best=null,value=0;
  for(const [i,[a,b,p,,pickup,mark]] of line.entries()){
    const ch=chordAt(a), prev=line[i-1], length=(b-a)*E;
    if(a<0 || !ch || ch.strict || pickup || mark || !ch.pcs.includes(pc(p)) || !grid(a))continue;
    if(Math.abs(a*beats-Math.round(a*beats))>.001 || length<beat+.8)continue;
    const q=above(p,ch);
    if(!q || q>limit || ch.pcs.includes(pc(q)) || distance(q,ch.bass)===1)continue;
    if(prev && (Math.abs(q-prev[2])>7 || prev[2]===p))continue;
    const len=beat===3?(length>=5.5?3:2):length>=3.6?2:1;
    if(length-len<.7)continue;
    // The third of a chord delayed by its fourth is the clearest of these.
    const score=1+(ch.pcs.indexOf(pc(p))===1?.7:0)+(i===line.length-1?.8:0)
      +(prev && prev[2]===q?.8:prev && prev[2]>q?.35:0)+(Number.isInteger(a)?.5:0)+.8*rand();
    if(score>value){best={i,len,q};value=score;}
  }
  if(best && value>1.75){
    const x=line[best.i], at=x[0]+best.len/E;
    line.splice(best.i,1,[x[0],at,best.q,x[3],false],[at,x[1],x[2],x[3],false]);
  }
  let left=Math.ceil(spans.at(-1)[1]/2);
  for(let i=0;i+1<line.length && left;i++){
    const x=line[i],next=line[i+1],gap=next[2]-x[2],ch=chordAt(next[0]-1/E);
    if(x[4]||x[5]||next[4]||next[5]||!ch||ch.strict||Math.abs(gap)<3||Math.abs(gap)>4)continue;
    if(x[0]<0 || Math.abs(next[0]-x[1])>.001 || (x[1]-x[0])*E<1.95 || !grid(next[0]))continue;
    const step=[1,2].map(d=>x[2]+Math.sign(gap)*d)
      .find(q=>Math.abs(next[2]-q)<=2 && scale(ch).includes(pc(q)));
    if(step===undefined || rand()<.3)continue;
    x[1]=next[0]-1/E;
    line.splice(i+1,0,[x[1],next[0],step,x[3],false]);
    i++;left--;
  }
}

// Rejoin a line whose halves were solved in different octaves. Move the
// part that leaves the line inside its compass, upward when it is climbing
// towards a high point.
export function joinOctaves(line,rising,lo=55,hi=86) {
  for(let i=1;i<line.length;i++){
    const gap=line[i][2]-line[i-1][2];
    if(Math.abs(gap)<=12)continue;
    const dir=Math.sign(gap);
    const moves=[[line.slice(i),-12*dir],[line.slice(0,i),12*dir]]
      .filter(([part,by])=>part.every(x=>x[2]+by>=lo && x[2]+by<=hi))
      .sort((a,b)=>rising?b[1]-a[1]:0);
    if(moves.length)for(const x of moves[0][0])x[2]+=moves[0][1];
  }
}

// Reserve one note for the climax. Lift the crest of its last phrase
// above everything the listener has heard so far.
export function raiseCrest(line,spans,{E,beats,over,limit,reach=9}) {
  const chordAt=t=>spans.find(([a,b])=>a<=t+1e-6 && t<b-1e-6)?.[2];
  let best=null,value=Infinity;
  for(let i=0;i<line.length-1;i++){
    const [a,b,p]=line[i],ch=chordAt(a);
    if(a<0 || line[i][5] || !ch || (b-a)*beats<.9)continue;
    const next=line[i+1][2],prev=line[i-1]?.[2]??p;
    for(let q=Math.max(p,over+1);q<=limit;q++){
      if(!ch.pcs.slice(0,3).includes(pc(q)))continue;
      const jumps=[q-prev,q-next];
      if(jumps.some(d=>Math.abs(d)>reach||[6,10,11].includes(Math.abs(d))))continue;
      const c=(q-p)*.6+jumps.reduce((s,d)=>s+Math.max(0,Math.abs(d)-4)*.8,0)
        +(a*beats%1?1.5:0)-Math.min(2,(b-a)*beats)*.8+2*Math.abs(a/spans.at(-1)[1]-.5);
      if(c<value){best=[i,q];value=c;}
    }
  }
  if(!best)return false;
  line[best[0]][2]=best[1];
  return true;
}

export function bassPath(spans, previous, floor = 28) {
  let paths = [{ cost: 0, pitch: previous, line: [] }];
  for (let i = 0; i < spans.length; i++) {
    const ch = spans[i][2];
    const notes = range(floor, floor + 17).filter(p => pc(p) === ch.bass);
    paths = notes.map(pitch => paths.map(p => {
      const leap = p.pitch == null ? 0 : Math.abs(p.pitch - pitch);
      const cost = p.cost + 0.19 * Math.abs(pitch - floor - 8)
        + 0.35 * leap + Math.max(0, leap - 5) * 1.6;
      return { cost, pitch, line: p.line.concat(pitch) };
    }).sort(byCost)[0]);
  }
  return paths.sort(byCost)[0].line;
}

// Make room for a change of harmony inside a long melodic note. A consonant
// common tone can stay tied. A suspension has to resolve by step.
export function shapeLine(input, spans, opts) {
  const { E, beats, root, theme, previous, altitude, cadence, closing, scale, ceiling=86 } = opts;
  const chordAt = t => spans.find(([a, b]) => t >= a - 1e-7 && t < b - 1e-7)?.[2] ||
    (t < 0 ? spans[0][2] : spans.at(-1)[2]);
  const line = [];
  for (const x of input) {
    let current = x.slice();
    for (const [start, , ch] of spans.slice(1)) {
      if (start <= current[0] + 1e-6 || start >= current[1] - .01 || ch.pcs.includes(pc(current[2]))) continue;
      const left = (current[1] - start) * E;
      if (left < 1.01 && !ch.strict && distance(current[2], ch.bass) !== 1) continue;
      const to = ch.pcs.flatMap(c => [-1, 0, 1].map(d => current[2] + c - pc(current[2]) + d * 12))
        .sort((a,b) => (Math.abs(a-current[2]) - Math.abs(b-current[2])) || a - b)[0];
      const suspend = current[2] > to && current[2] - to <= 2 && left >= 3 && !ch.strict
        && !ch.pcs.some(c => distance(c, current[2]) === 1);
      const at = start + (suspend ? 1 / E : 0);
      const end = current[1];
      current[1] = at;
      line.push(current);
      current = [at, end, to, current[3], false];
    }
    line.push(current);
  }
  if (!line.length) return line;
  // Keep a short list of alternative paths. Track the *last two* pitches so
  // that a leap can be answered by step and a repeated note can have purpose.
  let paths = [{ cost: 0, pitches: [], last: previous, iv: 0 }];
  for (let k = 0; k < line.length; k++) {
    const [a, b, target, , pickup, mark] = line[k];
    const ch = chordAt(a);
    const long = (b - a) * beats >= .92;
    const down = Math.abs(a - Math.round(a)) < 1e-5;
    const last = k === line.length - 1;
    const want = k ? target - line[k-1][2] : 0;
    const set = [];
    const endRoot = last && (closing || cadence && ch.root === root);
    const isLean = theme && !last && (b - a)*E <= 2.01 && line[k+1][2] < target && target-line[k+1][2] <= 2;
    const mayPass = (!long && !down || pickup || isLean) && !ch.strict && !last;
    // Marked attacks specify an interval or an intentional repeated
    // pitch. Solve the surrounding line towards and away from that note.
    const fixed=mark && !ch.strict && scale(ch).includes(pc(target)) && (!endRoot || pc(target)===root);
    // If the line around it has changed octave, a marked note goes too.
    if(fixed)for(const [p,cost] of [[target,0],[target-12,7],[target+12,7]])
      if(!cost || p>=55 && p<=86)set.push({p,cost,member:ch.pcs.includes(pc(p))});
    for (let p = Math.max(55, altitude - 13); !fixed && p <= Math.min(86, altitude + 13); p++) {
      const member = ch.pcs.includes(pc(p)), foreign = !member && !scale(ch).includes(pc(p));
      if ((!member && !mayPass) || foreign || (endRoot && pc(p) !== root)) continue;
      if (!member && distance(p, ch.bass) === 1 && !isLean) continue;
      let cost = (theme ? 1.8 : .95) * Math.abs(target - p) + .055 * Math.abs(p - altitude);
      // The top of the register belongs to the climax of the piece.
      cost += 2.4 * Math.max(0, p - ceiling);
      if (!member) cost += isLean && p === target ? 0 : .65;
      if (ch.pcs.indexOf(pc(p)) === 3 && long) cost += .9;
      if (!member && ch.pcs.some(q=>distance(p,q)===1) && !isLean) cost += .65;
      if (last && !endRoot && pc(p) === ch.root) cost -= .4;
      for (const [,z,h] of spans) {
        if (z <= a || h === ch) continue;
        const s = spans.find(([,,c])=>c===h)[0];
        if (s >= b - .01) break;
        if (!h.pcs.includes(pc(p))) cost += Math.min(z-s, b-s) * beats * (h.strict ? 16 : 4);
      }
      set.push({p, cost, member});
    }
    const next = [];
    for (const {p, cost, member} of set) {
      for (const path of paths) {
        const iv = path.last == null ? 0 : p - path.last;
        const d = Math.abs(iv);
        let pen = .1 * d + .8 * Math.max(0, d - 5);
        if (path.last != null) {
          if (d === 6 || d === 10 || d === 11) pen += 7;
          if (d > 9) pen += (d-9)*3;
          if (k && d === 0) pen += (path.iv === 0 && k>1 ? 8 : want ? 3.3 : 1.2);
          if (k && want && Math.sign(want) !== Math.sign(iv)) pen += theme ? 2.6 : 1.3;
          if (k && Math.abs(path.iv) >= 5 && Math.sign(iv) === Math.sign(path.iv)) pen += 1.9 + d * .45;
          if (k && Math.abs(path.iv) >= 5 && d <= 2 && iv * path.iv < 0) pen -= .8;
          if (k && (!member || !path.member) && d>2) pen+=2.5*(d-2);
          if (k && !path.member && !member) pen += 4;
          if (k && path.pitches.at(-2) === p && d >= 5) pen += 1.6;
          if (k>=3 && path.pitches.at(-2)===p && path.pitches.at(-3)===path.last) {
            // Stop a repeated two-note rocking motion taking over a tune.
            pen += path.pitches.at(-4)===p ? 14 : (b-a)*E<2.05 ? 6 : 3.2;
          }
          if (!k) pen *= .56;
        }
        next.push({ cost: path.cost + cost + pen, last:p, iv, member, pitches:path.pitches.concat(p) });
      }
    }
    // Limit duplicate histories while retaining different solutions for the cadence.
    const seen = new Set();
    paths = next.sort(byCost).filter(x=>{
      const key = x.last*64+x.iv;
      if (seen.has(key)) return false;
      seen.add(key); return true;
    }).slice(0,14);
    if (!paths.length) return line;
  }
  const best = paths[0].pitches;
  return line.map((x,i)=>{ x[2]=best[i];return x; });
}

// A choir distributes one chord across its desks. It needs one third, a
// foundation, and occasionally the colour note, with space below the tune.
export function spreadChord(ch, desks, melody, lowNote, energy, previousTop, sounding=[]) {
  if (!desks.length) return [];
  const upper = melody.length ? Math.max(...melody) : Infinity;
  const center = melody.length ? melody.reduce((a,b)=>a+b,0)/melody.length : Infinity;
  const under = center >= 62 && center < 96;
  const all = desks.map(d=>({...d, parts:[]}));
  const seats = all.flatMap((d,index) => Array.from({length:d.count},(_,v)=>({
    index,v,lo:d.lo,hi:d.hi,prev:d.prev?.[v],target: d.lo+(d.hi-d.lo)*(v+1)/(d.count+1),
  }))).sort((a,b)=>a.target-b.target);
  const base = lowNote == null ? 0 : lowNote;
  const pcs = ch.pcs;
  // Count pitches the other players are already sustaining. Inversions
  // can put the third in the bass, and the tune can supply the colour.
  let mask=0;
  for(const p of sounding.concat(lowNote==null?[]:[lowNote])){
    const k=pcs.indexOf(pc(p));
    if(k>=0)mask|=1<<k;
  }
  let paths = [{cost:0,notes:[],mask}];
  for (let i=0;i<seats.length;i++) {
    const {lo,hi,prev,target}=seats[i];
    const candidates=range(lo,hi).filter(p=>pcs.includes(pc(p)));
    const next=[];
    for (const p of candidates) {
      const bit=1<<pcs.indexOf(pc(p));
      const gap=p-base;
      let local=.24*Math.abs(p-target);
      if (prev != null) local += .48 * Math.abs(p-prev) - (prev===p?.72:0);
      if (p<51 && gap<9) local+=1.4*(9-gap);
      if (p < 55 && (bit===8 || (bit===2 && gap<12))) local+=4;
      // A major seventh can float over the root. Avoid its inversion
      // (a minor ninth above the bass) and doubling it next to the tune.
      if (lowNote!=null && pc(gap)===1) local+=gap<=13?12:4;
      if (bit===8 && melody.some(m=>distance(m,p)===1)) local+=5;
      if (sounding.includes(p)) local+=9;
      if (sounding.some(n=>Math.abs(n-p)===1))local+=9;
      if (sounding.some(n=>n<52 && Math.abs(p-n)<5))local+=6;
      if (melody.includes(p)) local+=3.5;
      if (melody.some(m=>Math.abs(m-p)===1)) local+=12;
      if (melody.some(m=>Math.abs(m-p)===13)) local+=3.5;
      if (melody.some(m=>distance(m,p)===1)) local+=2.4;
      if (under && p>center-3) local+=2+Math.max(0,p-center)*.43;
      if (under && p>=upper && energy<.75) local+=2.5;
      if (i===seats.length-1 && previousTop) local+=.08*Math.abs(previousTop-p);
      for(const path of paths) {
        const last=path.notes.at(-1);
        if (last != null && p<=last) continue;
        let cost=path.cost+local;
        if (last!=null) {
          const space=p-last;
          if (space<3)cost+=space===1?15:4;
          if (path.notes.some(n=>p-n===13))cost+=10;
          if (last<54 && space<5)cost+=(5-space)*2;
          if (space>10)cost+=(space-10)*.8;
        }
        if(path.mask&bit)cost+=bit===2?2:bit===8?8:.35;
        else cost-=bit===2?6:bit===1?4:bit===4?2.2:2.5;
        next.push({cost,notes:path.notes.concat(p),mask:path.mask|bit});
      }
    }
    // If registers collide, thin the desk instead of forcing a crossing.
    if (!next.length) break;
    const seen=new Set();
    paths=next.sort(byCost).filter(x=>{
      const key=x.notes.at(-1)*16+x.mask;
      if(seen.has(key))return false;
      seen.add(key);return true;
    }).slice(0,32);
  }
  paths[0].notes.forEach((p,i)=>all[seats[i].index].parts.push(p));
  return all.map(d=>d.parts);
}

// A short second voice for a theme. Start off the main attacks, walk
// through held notes, then rest before the cadence. Search the phrase
// together so the answer has its own direction and breathing point.
export function answerPhrase(lead,spans,rangeOfPart,opts) {
  const {E,beats,from,until,brief,previous}=opts;
  const [lo,hi]=rangeOfPart;
  const chordAt=at=>spans.find(([a,b])=>a<=at+1e-6 && b>at+1e-6)?.[2]||spans.at(-1)[2];
  const cells=[];
  const center=lead.reduce((acc,v)=>acc+v.pitch,0)/lead.length;
  const below=center>(lo+hi)*.5;
  const target=Math.max(lo+4,Math.min(hi-4,center+(below?-8:8)));
  const beat=E/beats;
  const leadAt=t=>lead.findLast(n=>n.b0<=t+.001);
  const minLen=1.25/E;
  function propose(a,b){
    if (a<from || b>until+.001 || (b-a)<minLen || (cells.length && a<cells.at(-1).b-.001))return;
    if (lead.some(n=>Math.abs(n.b0-a)<.4/E))return;
    const ch=chordAt(a);
    const over=lead.filter(n=>n.b1>a+.15/E && n.b0<b-.15/E);
    const next=chordAt(b-.02/E);
    const options=range(lo,hi).filter(p=>ch.pcs.slice(0,3).includes(pc(p)) && next.pcs.includes(pc(p))
      && over.every(n=>{
        const gap=Math.abs(p-n.pitch);
        if(gap<3 || (below ? p>=n.pitch:p<=n.pitch))return false;
        return ![1,6,11].includes(gap%12);
      }));
    if(options.length)cells.push({a,b,options,lead:leadAt(a)?.pitch??center});
  }
  for (let k=0;k<lead.length;k++) {
    const n=lead[k],end=Math.min(until-(brief?.55:.28)/beats,lead[k+1]?.b0??n.b1);
    let at=n.b0+Math.max(1,beat*2/3)/E;
    if (n.b0<.15 && until>2)at=Math.max(at,.5);
    // An answer can run up to the next beat, even across a breath.
    if (end-at<minLen || (brief && k===0))continue;
    const enough=end-at>=(beat+1.75)/E;
    const pivot=Math.round((at+.47*(end-at))*E)/E;
    if(enough && pivot-at>=minLen && end-pivot>=minLen){
      propose(at,pivot);propose(pivot,end-.08/E);
    }else propose(at,end-.08/E);
    if(brief && cells.length>=2)break;
    if(cells.length>=7)break;
  }
  if(!cells.length) return [];
  // Recall the soloist's opening intervals in the reply. Follow the
  // shape even if the new harmony calls for a smaller interval.
  const call=lead.slice(0,4).map(n=>n.pitch);
  let paths=[{cost:0,last:previous,notes:[],iv:0}];
  for(const [j,cell] of cells.entries()){
    const {options,lead:other}=cell;
    const next=[];
    for(const p of options)for(const path of paths){
      const gap=pc(Math.abs(other-p));
      let cost=path.cost+.31*Math.abs(p-target)+([3,4,8,9].includes(gap)?-.8:gap===0?2:.3);
      const iv=path.last==null ? 0:p-path.last;
      const d=Math.abs(iv);
      if (path.last!=null) {
        cost+=d*.34+Math.max(0,d-4)*1.4;
        if (j && j<call.length) {
          const echo=call[j]-call[j-1];
          cost+=.52*Math.abs(iv-echo);
          if (iv===echo && d>0) cost-=1.3;
        }
        if(!d && j)cost+=path.iv===0?7:2.6;
        if(j && (other-cells[j-1].lead)*iv<0)cost-=1.8;
        if(j && Math.abs(path.iv)>3 && path.iv*iv<0)cost-=.9;
        if(j && [0,7].includes(gap) && gap===pc(Math.abs(cells[j-1].lead-path.last)) && d)cost+=4;
      }
      next.push({cost,iv,last:p,notes:[...path.notes,p]});
    }
    paths=next.sort(byCost).slice(0,10);
  }
  const answer=[];
  for (let j=0;j<cells.length;j++){
    const {a,b}=cells[j],p=paths[0].notes[j];
    const prev=answer.at(-1);
    if(prev && prev.p===p && a-prev.b<.24/E)prev.b=b;
    else answer.push({a,b,p});
  }
  return answer;
}

// Give a resting soloist's opening figure to a player already moving.
// Keep the accents on that player's grid, contracting a two-bar idea
// into one bar. Both outside notes belong to the sounding chord.
export function motifEcho(motif, slots, tones, scale) {
  const [a,b,c]=motif.durs;
  if (!c) return [];
  const unit=slots/(a+b+c);
  const middle=Math.max(1,Math.min(slots-2,Math.round(a*unit)));
  const last=Math.max(middle+1,Math.min(slots-1,Math.round((a+b)*unit)));
  const steps=motif.steps;
  const intervals=[steps[1]-steps[0],steps[2]-steps[1]].map(d=>d*12/7);
  const options=range(tones[0],tones.at(-1)).filter(p=>tones.includes(p) ||
    (last-middle<=slots*.25 && scale.includes(pc(p))));
  let best=Infinity, pitches;
  for (const x of tones) for (const y of options) for (const z of tones) {
    if (!tones.includes(y) && (Math.abs(y-x)>2 || Math.abs(y-z)>2))continue;
    const cost=[y-x,z-y].reduce((s,d,i)=>s+Math.abs(d-intervals[i])+
      (Math.sign(d)!==Math.sign(intervals[i])?4:0)+Math.max(0,Math.abs(d)-5)*2,0);
    const score=cost+.19*Math.abs(x-tones[1]);
    if (score<best) { best=score; pitches=[x,y,z]; }
  }
  return [0,middle,last].map((at,i)=>({at,pitch:pitches[i],length:[middle,last-middle,slots-last][i]}));
}

// Keep an ostinato recognizable at the scale of a phrase. Short groups
// take different slices of the same cell. Adjacent notes can move even
// when the main voice rules out the composer's first choice.
export function figurePitch(l,tones,pos,group,j,bar,answer,over) {
  const cell=l.cell;
  const cycle=l.process==='cycle';
  const growth=l.process==='grow';
  let idx=cycle?l.phase+pos:answer?group+bar:j;
  // The first statement establishes the cell. The next two bars open
  // out, and the fourth turns back towards the first.
  const phase=bar%4;
  if(!answer && !cycle){
    if(phase===1 && group%2)idx+=1;
    if(phase===2 && group>0)idx+=growth?2:group;
    if(phase===3 && group===0)idx+=1;
    if(!growth && l.grouping[group]<=2 && group%2)idx+=1;
  }
  let point=cell[idx%cell.length];
  if(!answer && phase===3 && group>0 && !cycle)point=3-point;
  const preferred=tones[point%tones.length];
  const recent=l.recent||[];
  const prev=recent.at(-1);
  let best=preferred,cost=Infinity;
  for(let k=0;k<tones.length;k++){
    const p=tones[k];
    let c=.78*Math.abs(p-preferred);
    if (prev!=null) {
      const gap=Math.abs(p-prev);
      if(!gap)c+=answer?2:5;
      if(gap>7)c+=.9*(gap-7);
      if(gap===6)c+=1.8;
      if(p===recent.at(-2) && prev===recent.at(-3)) {
        c+=recent.at(-4)===p ? 8:2;
        if(recent.at(-5)===prev)c+=3;
      }
    }
    if (over){
      const gap=Math.abs(p-over.pitch);
      if(gap<2)c+=9;
      if(distance(p,over.pitch)===1)c+=6;
      if(gap===2)c+=1.2;
    }
    if(c<cost){best=p;cost=c;}
  }
  l.recent=[...recent.slice(-4),best];
  return best;
}
