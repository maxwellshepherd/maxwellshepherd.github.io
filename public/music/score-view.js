import { makeSky } from './art.js';

const $ = id=>document.getElementById(id);
export const capital = str => str.charAt(0).toUpperCase()+str.slice(1);
export const clock = time => {
  const sec=Math.max(0,Math.floor(time));
  return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
};
export const musicType = s => String(s)
  .replace(/\b([A-G])b(?=m|add|sus|\d|\b)/g,'$1♭').replace(/([A-G])#/g,'$1♯')
  .replace(/\bb(?=[ivIV]+\b)/g,'♭');
export const tonality = i=>musicType(i.key)+' '+({aeolian:'minor',ionian:'major'}[i.mode]||capital(i.mode));
const colors={strings:'#efc07e',brass:'#ec8f79',winds:'#79d0be',keys:'#93b9ea',percussion:'#d2abea'};
const names={
  vln:'Violins',vla:'Violas',vc:'Cellos',basses:'Basses',horns:'Horns',tbn:'Trombones',
  trumpets:'Trumpets',tpt:'Trumpets',trombones:'Trombones',tuba:'Tuba',timp:'Timpani',
  glock:'Glockenspiel'
};
const synthTracks={
  impact:['Impact','#ff7aae'],reverse:['Reverse','#e9affc'],
  pulse:['Gated keys','#8fc5f8'],reese:['Reese bass','#64cfc5'],bloom:['Saw stack','#9eb9fe'],
  descant:['Descant','#ffd7e5'],halo:['Choir','#fab0e5'],lead:['Lead','#ffa481'],harmony:['Harmony','#efa8d7'],double:['Octave','#fbaf86'],
  chop:['Chops','#ff9e82'],pluck:['Pluck','#7be7f3'],spark:['Bells','#7be7f3'],
  pad:['Pad','#b09bfc'],chords:['Chords','#988bff'],bass:['Bass','#6ce3b6'],
  kick:['Kick','#ff7aae'],tom:['Toms','#ff7aae'],clap:['Clap','#ffd480'],snap:['Snap','#ffd480'],
  hat:['Hats','#b8ccff'],open:['Hats','#b8ccff'],shaker:['Shaker','#b8ccff'],
  crash:['Cymbal','#e1a7fa'],wash:['Sweep','#d290f4'],rise:['Sweep','#d290f4']
};
const deskOrder=('lead harmony double halo descant chop pluck spark pad chords bloom pulse bass reese kick tom snap clap hat open shaker crash impact rise wash reverse').split(' ');
const colour=tr=>synthTracks[tr]?.[1]||colors[family(tr)];
const family = tr=>/^(vln|vla|vc_|basses)/.test(tr)?'strings'
  : /^(horn|trump|tromb|tuba|tpt|tbn)/.test(tr)?'brass'
  : /^(clar|flut|bassoon|oboe)/.test(tr)?'winds'
  : /^(timp|perc|marimba|glock)/.test(tr)?'percussion':'keys';
const name=tr=>synthTracks[tr]?.[0] || (tr==='vc_solo'?'Solo cello':tr==='vln_solo'?'Solo violin':names[tr.split('_')[0]]||capital(tr.split('_')[0]));
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
const segment=(t,seq)=>clamp(seq.findLastIndex(x=>x<=t),0,seq.length-2);
const fraction=(t,seq,k)=>clamp((t-seq[k])/(seq[k+1]-seq[k]));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

export class Score {
  constructor(onVisible=()=>this.paint()){
    this.sky=makeSky($('landscape'),$('constellation'));
    this.canvas=$('viz');
    this.ctx=this.canvas.getContext('2d');
    this.legend=new Map();
    this.resize=new ResizeObserver(()=>{
      this.size();
      if (this.source)this.paint();
    });
    this.resize.observe(this.canvas);
    this.visible=true;
    new IntersectionObserver(([entry])=>{
      this.visible=entry.isIntersecting;
      if(this.visible)onVisible();
    }).observe(this.canvas);
    this.size();
  }
  size(){
    const dpr=Math.min(2,devicePixelRatio||1);
    const {width,height}=this.canvas.getBoundingClientRect();
    this.canvas.width=Math.round(width*dpr);
    this.canvas.height=Math.round(height*dpr);
    this.w=width;this.h=height;
    this.ctx.scale(dpr,dpr);
  }
  connect(source,preview){
    this.source=source;this.preview=preview;
    this.section=null;
    this.lastInfo=null;
    $('preview').hidden=!preview;
    this.sky(-1,[],source.current?.electronic);
    this.update();
  }

  // All clocks, including the section ruler, use the performed tempo map.
  update(){
    const {current:i,now:t,origin}=this.source;
    if(!i)return;
    const sec=i.piece+'-'+i.secIdx;
    if(this.section!==sec){
      this.section=sec;
      text('piece','Piece '+String(i.piece).padStart(2,'0'));
      text('section',capital(i.section));
      text('key',tonality(i));
      text('meter',i.meter);
      text('tempo',i.bpm+' bpm');
      $('tempo').title=i.meter==='6/8'?'Dotted-quarter beats per minute':'Quarter-note beats per minute';
      const form=$('form');
      form.setAttribute('aria-label',i.form.map((role,j)=>capital(role)+(j===i.secIdx?' (current)':'')).join(', '));
      form.replaceChildren(...i.form.map((role,j)=>{
        const bar=document.createElement('span');
        bar.title=capital(role);
        bar.className=j===i.secIdx?'now':j<i.secIdx?'done':'';
        bar.style.flex=i.lengths?.[j]||1;
        return bar;
      }));
      this.marker=form.children[i.secIdx];
    }
    const b=segment(t,i.barTimes);
    text('secprog','Bar '+(i.sectionBar+b+1)+' of '+i.sectionBars);
    this.marker.style.setProperty('--pos',(100*(i.sectionBar+b+fraction(t,i.barTimes,b))/i.sectionBars).toFixed(2)+'%');
    const chord=i.chords.findLast(ch=>ch.t<=t) || i.chords[0];
    text('chord',musicType(chord.name));
    text('roman',musicType(chord.num));
    text('clock',clock(t-origin));
    const k=segment(t,i.beatTimes), f=fraction(t,i.beatTimes,k);
    const d=i.intensity[k]*(1-f)+i.intensity[k+1]*f;
    $('energy').style.transform='scaleX('+d.toFixed(4)+')';
    text('dynamic',i.electronic?Math.round(100*d)+'%':d<.16?'pp':d<.29?'p':d<.45?'mp':d<.63?'mf':d<.82?'f':'ff');
    if (this.lastInfo!==i) {
      this.lastInfo=i;
      const instruments=new Map();
      const append=tr=>{
        const nm=name(tr);
        if(!instruments.has(nm))instruments.set(nm,tr);
      };
      for(const role of ['mel','ost','pad','bass'])for(const layer of i.layers)if(layer.role===role)append(layer.track);
      const stop=this.preview?t+this.previewWindow():i.t1;
      for(const n of this.source.notes)if(n.t>=i.t0-.05 && n.t<stop-.05)append(n.track);
      if(!this.preview)for(const n of this.source.queue)if(n.type==='note' && n.t<stop-.05)append(n.track);
      this.legend.clear();
      const desks=[...instruments];
      if(i.electronic)desks.sort((a,b)=>deskOrder.indexOf(a[1])-deskOrder.indexOf(b[1]));
      $('orchestra').replaceChildren(...desks.map(([title,tr])=>{
        const part=document.createElement('span');
        part.className='part';
        const pin=document.createElement('i');
        pin.style.color=colour(tr);
        part.append(pin,title);
        this.legend.set(title,part);
        return part;
      }));
    }
    const active=new Set(this.source.notes.filter(n=>n.t<=t && n.t+n.dur+.12>t).map(n=>name(n.track)));
    for(const [title,el] of this.legend)el.classList.toggle('active',!this.preview && active.has(title));
    if(this.preview||!this.source.running||reduced.matches)this.paint();
  }

  previewWindow() {return this.w<440?14:21;}
  paint(){
    const {w,h,ctx:c,source:s,preview}=this;
    if (!s || !w || !h || !s.current)return;
    // Score view also animates the sky above the score. On the 3D stage
    // neither canvas needs painting until the score comes into view.
    if(!this.visible&&document.body.classList.contains('theatre'))return;
    const t=s.now, synth=s.current.electronic;
    const past=preview ? 0 : Math.min(w*.35/(w<440?32:47),Math.max(0,t-s.origin));
    const speed=preview ? (w-16)/this.previewWindow():w<440?32:47;
    const cursor=8+past*speed;
    const at=time=>cursor+(time-t)*speed;
    const t0=t-cursor/speed, t1=t+(w-cursor)/speed;
    const visible=s.notes.filter(n=>n.t+n.dur>=t0 && n.t<=t1);
    // The scheduler only commits a few seconds in advance. Use the score
    // itself for the far end, then the actual sample attacks near the cursor.
    if(!preview)for(const e of s.queue){
      if(e.type!=='note' || e.t>t1 || e.t<t0)continue;
      visible.push({...e,dyn:Array.isArray(e.dyn)?e.dyn[0][1]:e.dyn});
    }
    const floor=synth?12:preview?Math.min(45,...visible.map(n=>n.pitch))-3:25;
    const top=synth?94:preview?Math.max(77,...visible.map(n=>n.pitch))+3:93;
    const y=p=>h-11-((clamp(p,floor,top)-floor)/(top-floor))*(h-22);
    c.clearRect(0,0,w,h);
    c.fillStyle=synth?'#171a2c':'#111b27';
    c.fillRect(0,0,w,h);
    c.fillStyle='#c9d9ed10';
    for(let p=24;p<=96;p+=12)if(p>floor&&p<top)c.fillRect(0,Math.floor(y(p)),w,1);
    for(const i of s.infos){
      for(let j=0;j<i.beatTimes.length-1;j++){
        const x=at(i.beatTimes[j]);
        if(x<0 || x>w)continue;
        const bar=j%i.beats===0;
        c.fillStyle=bar?'#ceddf221':'#ceddf209';
        c.fillRect(Math.floor(x),0,1,h);
        if(bar){c.fillStyle='#ceddf253'; c.fillRect(Math.floor(x),0,1,5);}
      }
    }
    if(synth)visible.sort((a,b)=>Number(a.track==='lead'||a.track==='chop')-Number(b.track==='lead'||b.track==='chop'));
    for(const n of visible){
      const x=at(n.t), py=y(n.pitch), end=at(n.t+n.dur);
      const active=!preview && x<=cursor && end>=cursor;
      const width=Math.max(2.8,end-x-1.3);
      const size=clamp(h/42,2.5,3.8)*(n.primary||synth&&(n.track==='lead'||n.track==='chop'||n.pitch<28)?1.3:1);
      c.fillStyle=colour(n.track);
      c.globalAlpha=active?1:preview?.68+n.dyn*.31:x>cursor?.45+n.dyn*.37:.24;
      if(active){c.shadowBlur=8;c.shadowColor=c.fillStyle;}
      c.beginPath();
      if(c.roundRect)c.roundRect(x,py-size*.5,width,size,1.5);
      else c.rect(x,py-size*.5,width,size);
      c.fill();
      if(active){
        c.shadowBlur=0;
        c.fillStyle='#fff4cc';c.fillRect(cursor-1.6,py-size*.52,3.2,size*1.04);
      }
    }
    c.globalAlpha=1;
    if(!preview){
      c.fillStyle='#09101a4a'; c.fillRect(0,0,cursor,h);
      c.fillStyle=synth?'#9af8ff':'#ffdfaa';
      c.fillRect(cursor-.65,0,1.3,h);
      c.beginPath();c.moveTo(cursor-4,0);c.lineTo(cursor+4,0);c.lineTo(cursor,5);c.fill();
      this.sky(t,visible,synth);
    }
  }
}
