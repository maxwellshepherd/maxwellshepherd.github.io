import { composerFor } from './modes.js';
import { Player } from './player.js';
import { Score } from './score-view.js';
import { Choices } from './choices.js';

const $=id=>document.getElementById(id);
const icon=(id,kind)=>$(id).querySelector('use').setAttribute('href','#ic-'+kind);
const randomSeed=()=>Math.floor(Math.random()*999999999)+1;
const fromURL=Number(new URL(location.href).searchParams.get('seed'));
let seed=Number.isInteger(fromURL) && fromURL>0 && fromURL<=4294967295?fromURL:randomSeed();
let mode=new URL(location.href).searchParams.get('mode')==='synth'?'synth':'orchestra';
const modeButtons=[...document.querySelectorAll('#modes button')];
const stats=new URLSearchParams(location.search).get('stats');
let stage,stageOn=true,idleTimer;
try {stageOn=stats==='2'||sessionStorage.getItem('view')!=='score';}catch{}
function setView(on){
  stageOn=on;
  document.body.classList.toggle('theatre',on);
  document.querySelector('.mast-title').textContent=on?'Threshold':'An endless score';
  $('view').setAttribute('aria-pressed',String(on));
  $('view').querySelector('span').textContent=$('view').title=on?'Score view':'3D stage';
  icon('view',on?'score':'cube');
  stage?.show(on);
}
setView(stageOn);
function setMode(value){
  mode=value;
  const electronic=value==='synth';
  document.body.classList.toggle('synth',electronic);
  for(const b of modeButtons)b.setAttribute('aria-pressed',String(b.dataset.mode===value));
  $('tagline').textContent=electronic?'Synths and drums, composed as you listen.':'An orchestra that composes as you listen.';
  $('ensemble').textContent=electronic?'Synths & drums':'Orchestra';
  $('meter-name').textContent=electronic?'Energy':'Dynamics';
  $('viz').setAttribute('aria-label',electronic?'Scrolling electronic score. The lowest rows show drum hits. Higher notes appear higher up.':'Scrolling orchestral score. Each line shows when an instrument plays a note. Higher notes appear higher up.');
  document.title='Threshold · '+(electronic?'Synth-pop / EDM':'An endless score');
}
setMode(mode);
const feed=new Choices();
const score=new Score(resumeDrawing);

function link(){
  const u=new URL(location.href);
  u.search='';u.hash='';
  if(mode==='synth')u.searchParams.set('mode',mode);
  u.searchParams.set('seed',String(seed));
  if(stats==='1'||stats==='2')u.searchParams.set('stats',stats);
  return u.href;
}
function setStream(n,save=true){
  seed=n;
  $('stream').querySelector('span').textContent='Stream '+seed;
  if(save)history.replaceState(null,'',link());
  clearTimeout(copyTimeout);
  resetCopy();
}
function preview(n,save=false) {
  setStream(n,save);
  // Compose the actual opening locally. No AudioContext or sample requests
  // until Play. Use an independent composer so Play starts at exactly bar 1.
  const comp=composerFor(mode,seed);
  const {info,events,decisions}=comp.next();
  const infos=[info];
  while(infos.at(-1).t1<22) {
    const phrase=comp.next();
    infos.push(phrase.info);events.push(...phrase.events);
  }
  const notes=events.filter(e=>e.type==='note').map(n=>({...n,dyn:Array.isArray(n.dyn)?n.dyn[0][1]:n.dyn}));
  score.connect({current:info,infos,notes,now:info.t0,origin:info.t0},true);
  connectStage();
  feed.reset(false);
  feed.add(decisions.filter(d=>d.t<=info.t0+.075),info,info.t0);
}
let raf=0,last=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function animate(ms){
  // The stage follows every display refresh. Stop the separate score
  // loop when it's offscreen, especially in full-screen playback.
  if (!player.running || document.hidden || reduced.matches || (stageOn&&!score.visible)) {raf=0;return;}
  if(ms-last>=1000/40){score.paint();last=ms;}
  raf=requestAnimationFrame(animate);
}
function resumeDrawing(){
  cancelAnimationFrame(raf);
  score.paint();
  raf=requestAnimationFrame(animate);
}
function status(){
  const on=player.running && player.ctx?.state==='running';
  document.body.classList.toggle('playing',on);
  stage?.draw();
  $('status').textContent=document.body.classList.contains('loading')?'Loading…'
    :player.waiting && on?'Buffering…':on?'Playing':player.engine?'Paused':'Play score';
  $('play').setAttribute('aria-label',on?'Pause score':player.engine?'Resume score':'Play score');
  if('mediaSession' in navigator){
    try{navigator.mediaSession.playbackState=on?'playing':'paused';}catch{}
  }
}
const player=new Player({
  progress(fraction) {
    const percent=Math.round(fraction*100);
    $('bar').setAttribute('aria-valuenow',percent);
    $('fill').style.width=percent+'%';
  },
  beforeModeChange(value){
    if(!stageOn||!stage||stage.mode===value)return;
    connectStage(value,null);
    if(!stageOn||!stage.visible||document.hidden)return;
    // connectStage queued a frame with the instruments at rest. Let it
    // finish before playback, even if the tab is hidden mid-switch.
    return new Promise(resolve=>{
      const ready=()=>{
        document.removeEventListener('visibilitychange',ready);
        resolve();
      };
      document.addEventListener('visibilitychange',ready);
      requestAnimationFrame(ready);
    });
  },
  begin(n,value) {
    setMode(value);
    setStream(n);
    player.ctx.onstatechange=status;
    feed.reset(true);
    score.connect(player,false);
    connectStage();
  },
  decide(group){feed.add(group,player.current,player.origin);},
  tick(){score.update();},
  waiting(){status();}
});
let silent;
function enablePlayback(){
  try {if(navigator.audioSession)navigator.audioSession.type='playback';}catch{}
  // Older iOS versions need a playing media element for the audio route.
  if (/iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform==='MacIntel' && navigator.maxTouchPoints>1){
    if(!silent){
      silent=new Audio(new URL('silence.mp3',import.meta.url));
      silent.loop=true; silent.volume=.01;silent.setAttribute('playsinline','');
    }
    silent.play().catch(()=>{});
  }
  if('mediaSession' in navigator){
    try{
      navigator.mediaSession.metadata=new MediaMetadata({title:'Threshold',artist:'An endless score'});
      navigator.mediaSession.setActionHandler('pause',()=>{if(player.running)play();});
      navigator.mediaSession.setActionHandler('play',()=>{if(!player.running||player.ctx?.state!=='running')play();});
      navigator.mediaSession.setActionHandler('nexttrack',next);
    }catch{}
  }
}
let errorTimer;
function showMessage(message){
  clearTimeout(errorTimer);
  $('message').textContent=message;
  $('message').hidden=false;
  errorTimer=setTimeout(()=>$('message').hidden=true,9000);
}
function unavailable(message){
  setView(false);
  resumeDrawing();
  showMessage(message);
}
function connectStage(value=mode,source=player.engine?player:null){
  if(!stage||!stageOn)return;
  try{stage.connect(value,source);}
  catch(error){
    console.warn(error);
    unavailable('Couldn’t load the 3D stage. The score is still available.');
  }
}
async function loadStage(){
  try{
    const {Stage}=await import('./stage/index.js');
    stage=new Stage($('world'),unavailable);
    $('view').hidden=false;
    connectStage();
  }catch(error){
    console.warn(error);
    setView(false);
    $('view').hidden=true;
  }
}
$('view').onclick=()=>{
  setView(!stageOn);
  try{sessionStorage.setItem('view',stageOn?'stage':'score');}catch{}
  if(stageOn){
    if(stage)connectStage();else loadStage();
  }else resumeDrawing();
};
function wake(){
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  if(document.fullscreenElement||document.body.classList.contains('focus'))
    idleTimer=setTimeout(()=>document.body.classList.add('idle'),2700);
}
for(const event of ['pointermove','pointerdown','keydown'])
  document.addEventListener(event,wake,{passive:true});
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await $('stage').requestFullscreen();
  }catch{showMessage('Full screen is unavailable. Use Focus to fill the window.');}
};
document.addEventListener('fullscreenchange',()=>{
  const full=!!document.fullscreenElement;
  document.body.classList.toggle('fullscreen',full);
  $('full').setAttribute('aria-label',$('full').title=full?'Exit full screen':'Full screen');
  icon('full',full?'back':'full');
  wake();
});
async function changeTransport(action,loading){
  if(player.busy)return;
  $('message').hidden=true;
  if(loading){
    document.body.classList.add('loading');
    $('bar').classList.add('on');
    player.hooks.progress(0);
    status();
  }
  for(const b of modeButtons)b.disabled=true;
  $('play').disabled=$('next').disabled=true;
  try{await action();}
  catch(e){
    console.error(e);
    showMessage(e.message?.startsWith('The opening')?e.message:'Couldn’t start the score. Check your connection and press Play to retry.');
    if(!player.running)silent?.pause();
  }finally{
    for(const b of modeButtons)b.disabled=false;
    $('play').disabled=$('next').disabled=false;
    $('bar').classList.remove('on');
    document.body.classList.remove('loading');
    status();resumeDrawing();
  }
}
function play(){
  if(player.busy)return;
  if(!player.running || player.ctx?.state!=='running')enablePlayback();
  else silent?.pause();
  return changeTransport(()=>player.engine?player.toggle():player.start(seed,false,mode),!player.engine);
}
function next(){
  if(player.busy)return;
  let n=randomSeed();
  while(n===seed)n=randomSeed();
  if(!player.engine){preview(n,true);return;}
  return changeTransport(()=>player.start(n,!player.running),true);
}
for(const button of modeButtons)button.addEventListener('click',()=>{
  const value=button.dataset.mode;
  if(player.busy||value===mode)return;
  if(!player.engine){
    setMode(value);preview(seed,true);
  }else{
    if(stageOn)stage?.preload(value);
    changeTransport(()=>player.start(seed,!player.running,value),true);
  }
});
$('play').addEventListener('click',play);
$('next').addEventListener('click',next);
document.addEventListener('visibilitychange',()=>{if(!document.hidden && player.engine)resumeDrawing();});
reduced.addEventListener('change',resumeDrawing);

const volume=$('volume');
let remembered=Number(volume.value);
function adjust(){
  const v=Number(volume.value);
  if(v>0)remembered=v;
  icon('mute',v>0?'sound':'mute');
  $('mute').setAttribute('aria-label',v?'Mute':'Unmute');
  $('mute').title=v?'Mute (M)':'Unmute (M)';
  const percent=Math.round(v*100)+'%';
  volume.style.setProperty('--v',percent);
  volume.setAttribute('aria-valuetext',percent);
  player.setVolume(v);
}
volume.addEventListener('input',adjust);
$('mute').onclick=()=>{volume.value=Number(volume.value)>0?0:remembered;adjust();};
adjust();
let copyTimeout;
function resetCopy(){
  $('share').querySelector('span').textContent='Copy link';
  icon('share','link');icon('stream','link');
}
async function copy(){
  const u=link();
  try{
    await navigator.clipboard.writeText(u);
    if(u!==link())return;
    icon('share','check');icon('stream','check');
    $('share').querySelector('span').textContent='Copied';
    clearTimeout(copyTimeout);
    copyTimeout=setTimeout(resetCopy,2000);
  }catch{
    $('copyinput').value=u;
    $('copydialog').showModal();
    $('copyinput').select();
  }
}
$('share').onclick=$('stream').onclick=copy;
$('about').onclick=$('credits').onclick=()=>$('guide').showModal();
for(const [id,button] of [['guide','close'],['copydialog','closecopy']]){
  const modal=$(id);
  $(button).onclick=()=>modal.close();
  modal.addEventListener('click',e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  });
}
$('focus').onclick=()=>{
  const on=document.body.classList.toggle('focus');
  $('focus').setAttribute('aria-pressed',String(on));
  $('focus').querySelector('span').textContent=on?'Exit focus':'Focus';
  $('focus').title=on?'Exit focus (F)':'Focus mode (F)';
  icon('focus',on?'back':'focus');
  if(on)window.scrollTo({top:0});
  wake();
};
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.repeat||document.querySelector('dialog[open]'))return;
  const key=e.key.toLowerCase();
  if(e.target.closest('input,textarea,select,[contenteditable]'))return;
  if(key===' ' && e.target.closest('button,summary,a'))return;
  const control={' ':'play',n:'next',m:'mute',f:'focus'}[key];
  if(control){e.preventDefault();$(control).click();}
  if(key==='escape'&&document.body.classList.contains('focus'))$('focus').click();
});
preview(seed);
if(stageOn)loadStage();
else $('view').hidden=false;

// The offline diagnostics share the live event planner and sample engine.
// Load them only when a test requests a render.
window.renderOffline=(...args)=>import('./render.js').then(m=>m.renderOffline(...args));
window.renderEvents=(...args)=>import('./render.js').then(m=>m.renderEvents(...args));
