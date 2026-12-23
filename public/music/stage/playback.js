// Both stages use the same frame budget. The first step draws at native resolution. Each
// subsequent budget limits both the displayed image and the 3D pass.
// Keep the multisampled edges of wires and polished trim as long as possible.
const budgets=[Infinity,3600,2900,2350,1900,1550,1250,1000,800,640,520,410,320];
const steps=budgets.map((pixels,level)=>({
  level,pixels:pixels*1000,
  trace:level<3,
  lid:level<5,
  floor:level<6,
  rooftop:level<11,
  shadowSize:level<5?3072:level<9?2048:1536,
  msaa:level<10,
  wide:level<2?0:level<6?1:2,
  close:level<5?0:level<9?1:2
}));

export class PlaybackQuality {
  constructor(compact=false){
    // Start desktops at native detail. On touch devices and software
    // renderers, avoid an expensive calibration run in the opening bars.
    this.level=compact?6:0;
    this.retryAt=0;
    this.reset();
  }
  get profile(){return steps[this.level];}
  reset(){
    this.last=undefined;
    this.fast=0;
    this.clearWindow();
  }
  clearWindow(){
    this.elapsed=this.frames=this.late=0;
  }
  frame(ms,shot){
    const dt=ms-this.last;
    this.last=ms;
    // Exclude the first frame after a cut or reallocation. A background
    // tab, audio pause or a single delayed callback isn't sustained load.
    if(this.shot!==shot||!(dt>0)||dt>1000){
      this.shot=shot;
      this.fast=0;
      this.clearWindow();
      return this.profile;
    }
    this.elapsed+=Math.min(100,dt);
    this.frames++;
    if(dt>38)this.late++;
    if(this.elapsed<650||this.frames<8)return this.profile;

    // Allow a 30 Hz browser's timestamp rounding. Also catch uneven
    // delivery where short frames hide repeated missed refreshes.
    const mean=this.elapsed/this.frames;
    const overloaded=mean>33.6||this.late>this.frames*.12;
    this.fast=mean<27&&this.late<=1?this.fast+this.elapsed:0;
    const old=this.level;
    if(overloaded){
      const drop=mean>70?3:mean>48?2:1;
      this.level=Math.min(steps.length-1,old+drop);
      // Only delay a retry if we just tried to move up and failed.
      // A temporary stall can otherwise leave the picture soft for seconds.
      if(ms-this.upgradedAt<2200&&this.upgradedShot===shot){
        this.retryAt=ms+10000;
        this.failed=old;
        this.failedShot=shot;
      }
      this.upgradedAt=undefined;
    }else if(this.fast>=(old>6&&mean<21?1250:2400)&&old>0&&
      (ms>=this.retryAt||this.failedShot!==shot||old-1!==this.failed)){
      this.level--;
      this.upgradedAt=ms;
      this.upgradedShot=shot;
    }
    this.clearWindow();
    if(this.level!==old)this.reset();
    return this.profile;
  }
}
