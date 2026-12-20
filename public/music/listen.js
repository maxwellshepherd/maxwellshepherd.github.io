import { pairs, passages, reduction } from './listening-rounds.js';
import { renderAudio } from './render.js';

const get=s=>document.querySelector(s);
const players=[...document.querySelectorAll('#clips button')];
const answers=[...document.querySelectorAll('.pick button')];
const hint=get('#hint'), next=get('#next');
const count=6;
let round=0,score=0,deck,context,playing,clips,solution;
const heard=new Set();

function stop(){
  if(!playing)return;
  const {source,button,gain,frame}=playing;
  playing=null;
  cancelAnimationFrame(frame);
  gain.gain.setTargetAtTime(0,context.currentTime,.009);
  source.stop(context.currentTime+.05);
  button.setAttribute('aria-pressed','false');
  button.style.removeProperty('--progress');
}

async function play(i){
  const button=players[i];
  const same=playing?.button===button;
  stop();
  if(same)return;
  context??=new AudioContext();
  await context.resume();
  const source=context.createBufferSource();
  source.buffer=clips[i];
  const gain=context.createGain();
  source.connect(gain).connect(context.destination);
  const t=context.currentTime;
  gain.gain.setValueAtTime(.85,t);
  gain.gain.setTargetAtTime(0,t+source.buffer.duration-.14,.025);
  source.start(t);
  playing={source,button,gain};
  button.setAttribute('aria-pressed','true');
  source.onended=()=>{if(playing?.source===source)stop();};
  function update(){
    const fraction=(context.currentTime-t)/source.buffer.duration;
    button.style.setProperty('--progress',Math.min(100,fraction*100)+'%');
    playing.frame=requestAnimationFrame(update);
  }
  update();
  heard.add(i);
  if(heard.size===3 && get('#result').hidden){
    hint.textContent='Replay any line, or choose the return you recognize.';
    for(const option of answers)option.disabled=false;
  }
}
players.forEach((b,i)=>b.onclick=()=>play(i));

function pick(i){
  stop();
  const {mode,seed,idea,correct}=solution;
  const right=i===correct;
  if(right)score++;
  get('#score').textContent=score+' of '+round+' correct';
  get('#result strong').textContent=(right?'Correct. ':'')+'Return '+(correct?'B':'A')+' belongs to the theme.';
  get('#detail').textContent=idea+'.';
  const link=get('#piece');
  link.href='./?mode='+mode+'&seed='+seed;
  link.textContent='Hear stream '+seed;
  get('#result').hidden=false;
  get('.pick').hidden=hint.hidden=true;
  next.textContent=round===count?'Play again':'Next round';
  next.focus();
}
answers.forEach((b,i)=>b.onclick=()=>pick(i));

async function prepare(){
  stop();
  if(round===0 || round===count){
    round=score=0;
    deck={orchestra:pairs.orchestra.slice(),synth:pairs.synth.slice()};
  }
  const mode=round%2?'synth':'orchestra';
  const pool=deck[mode];
  const [pair]=pool.splice(Math.floor(Math.random()*pool.length),1);
  const correct=Math.random()<.5?0:1;
  get('#round').textContent=(mode==='synth'?'Synth':'Orchestra')+' · '+(round+1)+' / '+count;
  get('#score').textContent=score+' correct';
  heard.clear();
  get('#result').hidden=true;
  get('.pick').hidden=hint.hidden=false;
  for(const b of [...players,...answers])b.disabled=true;
  hint.textContent='Preparing the piano…';
  try{
    const music=pair.map(seed=>passages(mode,seed));
    const original=music[correct];
    solution={mode,correct,seed:pair[correct],idea:original.idea};
    const lines=[original.opening,...music.map(m=>m.answer)];
    const seconds=Math.min(6,...lines.map(p=>p.info.t1-p.info.t0));
    clips=[];
    for(const line of lines){
      const {buf}=await renderAudio(reduction(line,seconds),seconds+.6);
      clips.push(buf);
    }
    round++;
    for(const b of players)b.disabled=false;
    hint.textContent='Play all three lines to unlock your choice.';
    if(round>1)players[0].focus();
  }catch(error){
    console.error(error);
    hint.replaceChildren('The piano could not load. ');
    const retry=document.createElement('button');
    retry.textContent='Try again';
    retry.onclick=prepare;
    hint.append(retry);
    pool.push(pair);
  }
}
next.onclick=prepare;
window.addEventListener('pagehide',stop);
prepare();
