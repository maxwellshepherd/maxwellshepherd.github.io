// Compare the two ways to fill the same depth buffer. Run each twice,
// in opposite order, to spread warm-up and changes in the music across both.
const order=[true,false,false,true];
const name=single=>single?'Single pass':'Original';

export class StageComparison {
  constructor(){
    this.restart();
  }
  restart(){
    this.samples=[];
    this.start=this.measure=undefined;
    this.singlePass=order[0];
    this.result='';
  }
  frame(now,running,reset,width,height,wide){
    if(this.result)return;
    // Never compare two different screen sizes or camera angles.
    if(!wide||width!==this.width||height!==this.height){
      this.restart();
      this.width=width;
      this.height=height;
    }
    if(!wide||!running||reset){
      this.start=this.measure=undefined;
      this.status=!wide?'Select Full stage to compare':'Play to compare';
      if(!running||!wide)return;
    }
    this.start??=now;
    // Exclude shader setup and queued frames left by the other method.
    if(now-this.start>=1000){
      if(this.measure===undefined){
        this.measure=now;
        this.frames=0;
      }else{
        this.frames++;
        const elapsed=now-this.measure;
        if(elapsed>=4000){
          this.samples.push({frames:this.frames,elapsed,single:this.singlePass});
          if(this.samples.length===order.length){
            const fps=single=>{
              const pair=this.samples.filter(s=>s.single===single);
              return 1000*(pair[0].frames+pair[1].frames)/(pair[0].elapsed+pair[1].elapsed);
            };
            const original=fps(false),single=fps(true);
            this.singlePass=single>original;
            this.result='Original '+original.toFixed(1)+' · Single pass '+single.toFixed(1)+' fps';
            this.status=this.result+'\nUsing '+name(this.singlePass).toLowerCase();
            return;
          }
          this.singlePass=order[this.samples.length];
          this.start=now;
          this.measure=undefined;
        }
      }
    }
    this.status='Test '+(this.samples.length+1)+' of 4 · '+name(this.singlePass);
  }
}
