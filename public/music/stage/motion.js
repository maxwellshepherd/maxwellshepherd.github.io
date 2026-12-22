// Each pose is evaluated from audio time. No integration or frame counter,
// so a hidden tab, a slow frame or a paused transport cannot introduce drift.
export const clamp01=x=>Math.max(0,Math.min(1,x));
// Audio can advance in blocks longer than two video frames. Run the pose
// clock at wall speed between observations and correct drift gradually.
// Bound the correction by elapsed time so it can't reverse a camera move.
export function motionTime(previous,audible,elapsed){
  if(previous===undefined||!(elapsed>=0&&elapsed<.25))return audible;
  const estimate=previous+elapsed,error=audible-estimate;
  if(Math.abs(error)>.25)return audible;
  return estimate+elapsed*Math.max(-.08,Math.min(.08,error/.24));
}

export const smooth=x=>{x=clamp01(x);return x*x*(3-2*x);};
export const hold=(n,t,release=.14)=>t<n.t?0:clamp01(1-(t-n.t-n.dur)/release);
export const hit=(n,t,decay=6)=>t<n.t?0:Math.exp(-decay*(t-n.t));
export function strength(n,t){
  const a=t-n.t;
  let level=n.dyn;
  if(n.curve?.length>1){
    const c=n.curve;
    let j=1;
    while(j<c.length-1 && c[j][0]<a)j++;
    const [x,y]=c[j-1],[end,last]=c[j];
    level=y+(last-y)*clamp01((a-x)/(end-x||1));
  }
  if(n.rhythm && a>=0){
    const step=a/n.step;
    level*=n.rhythm[Math.floor(step)%n.rhythm.length]*(1-.64*(step%1));
  }
  if(n.patch==='backspin'||n.track==='reverse') level*=.07+.93*clamp01(a/n.dur);
  return clamp01(level);
}
// The electronic engine schedules linear attacks, exponential decays,
// occasional vocal swells and a final exponential release. Reconstruct
// those same gain curves for the moving resonators and their illumination.
export function energy(n,t){
  if(!n.envelope)return hold(n,t,.29)*(.18+.82*strength(n,t));
  const {attack,hold:floor,decay,release,peak,swell}=n.envelope;
  const age=t-n.t,d=n.dur,x=Math.min(age,d);
  if(age<0||age>=d+release)return 0;
  const decayAt=u=>floor+(1-floor)*Math.exp(-Math.max(0,u-attack)/decay);
  const ramp=(a,b,u)=>a+(b-a)*clamp01(u);
  let v=x<attack?x/attack:decayAt(x);
  if(n.track==='chop'&&x>=d*.33){
    v=x<d*.65?ramp(.73,.85,(x/d-.33)/.32):ramp(.85,.47,(x/d-.65)/.35);
  }else if(peak&&x>=d*.38){
    v=x<peak?ramp(decayAt(d*.38),floor*swell,(x-d*.38)/(peak-d*.38)):
      ramp(floor*swell,floor*(n.ending?.52:.85),(x-peak)/(d-peak));
  }
  if(age>d)v*=Math.pow(.0003/Math.max(.0003,v),(age-d)/release);
  if(n.rhythm&&n.step){
    const j=Math.floor(x/n.step),dt=x-j*n.step;
    const gate=n.rhythm[j%n.rhythm.length],last=j?n.rhythm[(j-1)%n.rhythm.length]*.43:0;
    v*=dt<.009?ramp(last,gate,dt/.009):gate*(.4+.6*Math.exp(-Math.max(0,dt/n.step-.23)/.25));
  }
  return clamp01(v*n.dyn);
}

// Follow the synchronized low-pass sweeps of the detuned bass, the
// layered bloom chord and the wave pad.
export function filterLift(n,t){
  if(!n.step)return 1;
  const dark=n.track==='reese',age=t-n.t;
  const beat=4*n.step*(dark&&n.arch===0?2:1);
  const j=Math.floor(Math.max(0,age)/beat);
  const u=clamp01((age-j*beat)/Math.max(.001,Math.min(beat,n.dur-j*beat)));
  const peak=dark?.33:.57;
  const accents=dark?[1,.59,.83,1.25]:n.patch==='tide'?[1,.53,1.18,.71]:[1,.78,1.24,.96];
  return accents[j%4]*(u<peak?u/peak:(1-u)/(1-peak));
}
export function loudest(notes,t,tracks){
  let loud=0;
  for(const n of notes)if(!tracks||tracks.includes(n.track))loud=Math.max(loud,energy(n,t));
  return loud;
}
// A felt mallet is down at onset, then recoils quickly. Rolls alternate hands.
export function strike(n,t,hand=0){
  let a=t-n.t;
  if(n.track==='timp_roll'||n.track==='cym_roll'){
    if(a>n.dur+.09)return 0;
    a-=hand*.075;
    if(a>-.075)a-=Math.round(a/.15)*.15;
  }
  return a<0?smooth(1+a/.105):Math.exp(-a*21);
}
