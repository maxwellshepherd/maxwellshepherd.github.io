import {capital,clock,musicType,tonality} from './score-view.js';

const topics={
  layer:['Orchestration','#f1bd85'], motif:['Melody','#85d5c2'],
  section:['Form','#c0afeb'], harmony:['Harmony','#98bfe6'],
  piece:['Starting point','#98bfe6'], pattern:['Rhythm','#e59a86'],
};
const meaning={
  emerge:'A quiet opening', still:'The music settles', song:'The melody takes the lead',
  shadow:'A darker passage', pulse:'A repeating figure sets the pace',build:'The orchestra gathers strength',
  breath:'A pause in the build', arrival:'The full orchestra enters',afterglow:'The sound softens',coda:'The closing phrase'
};
const contour={
  'leap up, then steps':'leaps up, then moves by step',arch:'rises and falls',rising:'climbs',
  'sighing fall':'falls like a sigh',valley:'dips and rises again'
};
const development={
  repeat:'The figure repeats',sequence:'The melody starts again on a different note',
  invert:'The tune turns upside down', augment:'The notes stretch to twice their length',
  fragment:'A fragment of the tune returns', answer:'The phrase answers itself',
  ornament:'Passing notes decorate the tune', climb:'The tune climbs higher',
  return:'The opening figure returns'
};
const contourWords={up:'rising',updown:'up and back',pendulum:'like a pendulum',broken:'broken chords',fifths:'alternating notes',rising3:'rising in threes',turn:'turn',arpdown:'falling'};
const label=d=>d.label;
const clean=s=>musicType(s).replace(/: /g,' · ').replace(/\b(\d+) bpm\b/g,'$1 bpm');
const choice=d=>clean(d.options[d.chosen].name);
const strip=s=>s.replace(/ \(.*?\)$/,'');
const plural=s=>/s$/.test(s)&&!s.endsWith('bass');
const collective=who=>who.length>1?who.slice(0,-1).join(', ')+' and '+who.at(-1):who[0];
function build(tag,cls,value) {
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(value)el.textContent=value;
  return el;
}

function summary(group,info) {
  const first=group[0];
  const get=key=>{const d=group.find(t=>t.label===key);return d?choice(d):null;};
  const L=label(first),w=choice(first);
  for(const key of ['Musical idea','Missing note','Bass reply','Handoff'])if(get(key))return get(key);
  if(info.electronic){
    if(get('Tempo'))return tonality(info)+' in 4/4 time, '+info.bpm+' bpm';
    if(get('Pluck tone') && get('Pad tone'))return get('Pluck tone')+' · '+get('Pad tone');
    if(get('Sound'))return get('Sound');
    if(get('Opening progression'))return get('Opening progression');
    if(get('Under the same melody'))return get('Under the same melody')+' under the returning hook';
    if(get('Third chord'))return 'The harmony moves to '+get('Third chord');
    if(get('Bass colour'))return get('Bass colour');
    if(get('Bass rhythm'))return get('Bass rhythm');
    return w;
  }
  if(get('Key') || get('Modulation'))return tonality(info)+' in '+info.meter+' time, '+info.bpm+' bpm';
  if(get('Opening texture') && info.ground)return 'Plucked cellos set out a four-bar bass line';
  if(get('Opening texture')){
    const player=capital(get('Opening melody'));
    const texture=get('Opening texture');
    if(texture.includes('a pulse'))return capital(texture.slice(11))+(plural(texture)?' set':' sets')+' the pulse before the '+player.toLowerCase()+' enter'+(plural(player)?'':'s');
    if(texture.startsWith('one'))return player+(plural(player)?' open':' opens')+' the piece alone';
    if(texture.startsWith('an'))return player+(plural(player)?' enter':' enters')+' over a sustained chord';
    return player+(plural(player)?' play':' plays')+' against a repeating figure';
  }
  if(get('Arc'))return capital(get('Arc'));
  if(get('Motif contour'))return 'A '+(get('Motif length')==='1 bar'?'one-bar':'two-bar')+' idea '+(contour[get('Motif contour')]||'begins the theme');
  for(const key of ['Five-note answer','Solo return','First return'])if(get(key))return capital(get(key));
  if(get('Theme'))return get('Theme');
  if(get('Development'))return development[get('Development')]||capital(get('Development'));
  if(get('Ground bass'))return capital(get('Ground bass'));
  if(get('Dialogue'))return capital(get('Dialogue'));
  if(get('Next section')){
    const heading=info.firstWave?'The theme passes to a soloist':
      info.arcKey==='dialogue' && info.section==='arrival'?'The soloists return':meaning[info.section];
    return heading+(get('Section length')?' for '+get('Section length'):'');
  }
  const added=group.filter(d=>d.label.endsWith('who joins'));
  const removed=group.filter(d=>d.label.endsWith('bows out'));
  if(get('Theme doubling'))return capital(get('Theme doubling'))+' share the theme';
  if(added.length){
    const who=capital(collective([...new Set(added.map(choice))]));
    if(added.length===1) {
      const role=added[0].label.split(':')[0];
      const verb=plural(who)?'':'s';
      return who+({Melody:' take'+verb+' the melody',Harmony:' hold'+verb+' the harmony',Bass:' join'+verb+' the bass line',Ostinato:' begin'+verb+' a repeating figure'}[role]||' enter'+verb);
    }
    return who+' enter together';
  }
  if(removed.length){
    const parts=[...new Set(removed.map(d=>strip(d.label.replace(' bows out',''))))];
    const who=capital(collective(parts));
    return who+(parts.length>1||plural(who)?' fall':' falls')+' silent';
  }
  const chord=get('Next chord')||get('Opening chord');
  if(chord){
    const sounding=info.chords.findLast(c=>c.t<=first.t+.075);
    return 'The harmony moves to '+(sounding?musicType(sounding.name):strip(chord));
  }
  if(get('Arrival mode'))return 'The climax '+({'burst into major':'turns to major','lift to Lydian':'brightens to Lydian','stay dark':'keeps its darker colour'}[get('Arrival mode')]||'begins');
  if(get('Pulse character'))return capital(get('Pulse character'));
  if(get('Timpani pattern'))return 'Timpani · '+get('Timpani pattern');
  if(get('How the phrase ends'))return ({
    'resolving home':'The phrase resolves to the home chord',
    'left open':'The phrase leaves the question open',
    'softly home':'The harmony settles gently back home',
    'on the dominant':'The dominant leaves the phrase unresolved',
    'a surprise turn':'A surprise chord delays the resolution',
    'climbing VI to VII':'The bass climbs from VI to VII'
  })[strip(get('How the phrase ends'))]||'The phrase comes to a close';
  if(get('Pedal point'))return get('Pedal point')==='free bass'?'The bass follows the chords':'The bass holds the tonic underneath';
  if(get('Harmonic rhythm'))return get('Harmonic rhythm')==='chord per bar'?'The chord changes each bar':'One chord lasts '+get('Harmonic rhythm').split(' per')[0];
  if(get('Mutation'))return capital(get('Mutation'));
  if(L==='Final chord')return w.startsWith('a major')?'The last chord turns to major':'The last chord stays in minor';
  if(L==='Bass line')return 'The bass moves by step';
  if(L==='Chord colour')return capital(w);
  if(L==='Into the arrival')return capital(w)+' leads to the climax';
  if(L==='Into the build')return capital(w)+' leads into the build';
  if(L==='Just before the arrival')return w.startsWith('a moment')?'A beat of silence before the climax':'The music drives straight into the climax';
  if(L==='End of the arrival')return w.startsWith('a hard')?'The orchestra breaks off':'The last chord rings on';
  return clean(L)+' · '+(contourWords[w]||w);
}

// Group related decisions from a single beat. Keep every option and its
// original probability available, even when several parts enter together.
function bundles(decisions){
  const start=decisions.some(d=>d.label==='Key'||d.label==='Modulation');
  const groups=new Map();
  const order=start?['layer','motif','section','piece','pattern']:['section','motif','layer','harmony','pattern','piece'];
  for(const d of decisions){
    let key=d.level;
    if(start && (key==='pattern'||key==='harmony'))key='piece';
    if(!start && key==='pattern' && d.label.includes(':') && decisions.some(x=>x.level==='layer'))key='layer';
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(d);
  }
  return order.filter(k=>groups.has(k)).map(k=>[k,groups.get(k)]);
}
function odds(details,group){
  const panel=build('div','odds');
  for (const d of group) {
    const who=d.label.replace(/: who joins$/,'').replace(/ bows out$/,' rests');
    panel.append(build('h3','',capital(clean(who))));
    if(d.options.length===1){
      panel.append(build('p','fact',capital(choice(d))));
      continue;
    }
    d.options.forEach(({name,p},idx)=>{
      const chosen=idx===d.chosen, value=100*p;
      const row=build('p',chosen?'win':'');
      row.style.setProperty('--w',value+'%');
      const word=d.label.endsWith('cell shape')?contourWords[name]||name:d.label==='Development'?development[name]||name:name;
      row.append(build('span','',clean(word)+(chosen?' ✓':'')),build('small','',(value<1?'<1':Math.round(value))+'%'));
      panel.append(row);
    });
  }
  details.append(panel);
}

export class Choices {
  constructor(){
    this.feed=document.getElementById('feed');
    this.count=document.getElementById('count');
    this.follow=document.getElementById('follow');
    this.follow.addEventListener('click',()=>{
      this.feed.querySelectorAll('[open]').forEach(el=>el.open=false);
      this.feed.scrollTop=0;
      this.follow.hidden=true;
      this.feed.focus({preventScroll:true});
    });
    this.feed.addEventListener('scroll',()=>{this.follow.hidden=this.feed.scrollTop<10 || !this.live;},{passive:true});
  }
  reset(live){
    this.feed.replaceChildren();
    this.live=live; this.total=0;
    this.count.textContent='';
    this.follow.hidden=true;
  }
  add(decisions,info,origin){
    if(!decisions.length)return;
    const stamp=clock(decisions[0].t-origin);
    const frag=document.createDocumentFragment();
    for(const [topic,group] of bundles(decisions)){
      const [name,tone]=info.electronic&&topic==='layer'?['Sound','#fba7d1']:topics[topic];
      const card=build('details','card');
      card.style.setProperty('--tone',tone);
      const row=build('summary');
      row.append(build('span','topic',name),build('time','',stamp),build('span','main',summary(group,info)));
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('aria-hidden','true');
      const use=document.createElementNS(svg.namespaceURI,'use');
      use.setAttribute('href','#ic-arrow');
      svg.append(use);
      row.append(svg);card.append(row);
      card.addEventListener('toggle',()=>{if(card.open && !card.querySelector('.odds'))odds(card,group);});
      frag.append(card);
    }
    const feed=this.feed;
    const reading=feed.scrollTop>6 || !!feed.querySelector('[open]') || feed.contains(document.activeElement) && feed!==document.activeElement;
    const anchor=reading?feed.firstElementChild:null;
    const y=anchor?.getBoundingClientRect().top;
    feed.prepend(frag);
    if(anchor)feed.scrollTop+=anchor.getBoundingClientRect().top-y;
    // Long-running streams retain a bounded history. Avoid removing an
    // open decision or a focused control as the listener reads back.
    while(feed.children.length>100){
      const last=feed.lastElementChild;
      if(last.open || last.contains(document.activeElement)){
        const other=Array.from(feed.children).reverse().find(el=>!el.open&&!el.contains(document.activeElement));
        if(!other)break;
        other.remove();
      }else last.remove();
    }
    this.total+=decisions.filter(d=>d.options.length>1).length;
    this.count.textContent=this.total.toLocaleString()+' choices';
  }
}
