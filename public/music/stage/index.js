import {finishes,applyFinishes} from './finishes.js';
import * as T from '../vendor/three.module.min.js';
import {Rig,clamp} from './rig.js';
import {motionTime} from './motion.js';
import {hall} from './hall.js';
import {club} from './club.js';
import {Lens} from './lens.js';
import {Director} from './director.js';
import {StageComparison} from './comparison.js';
import {PlaybackQuality} from './playback.js';

const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// iPadOS can request the desktop site and identify itself as macOS.
const ipad=/iPad/.test(navigator.userAgent)||
  (navigator.maxTouchPoints>1&&/Macintosh|MacIntel/.test(navigator.userAgent+' '+navigator.platform));

// Measure submitted frames without reading pixels or waiting for the GPU.
// Update the overlay once a second so it doesn't compete with the scene.
function frameStats(canvas,lens){
  const label=document.createElement('div');
  label.id='stage-stats';
  label.setAttribute('aria-hidden','true');
  canvas.after(label);
  const times=[];
  let start,last;
  return (now,running,reset,comparison,profile)=>{
    if(!running||reset||last===undefined){
      times.length=0;
      start=last=running?now:undefined;
    }else{
      times.push(now-last);
      last=now;
      if(now-start<1000)return;
    }
    const size=lens?.main||canvas;
    const details=[size.width+' × '+size.height,lens?.hdr.value?'HDR':'SDR'];
    if(lens?.main.samples)details.push(lens.main.samples+'× MSAA');
    else if(profile)details.push('Temporal AA');
    let rate=running?'Measuring…':'Paused';
    if(times.length){
      times.sort((a,b)=>a-b);
      const fps=1000*times.length/(now-start),p95=times[Math.ceil(times.length*.95)-1];
      rate=fps.toFixed(1)+' fps · p95 '+Math.round(p95)+' ms · peak '+Math.round(times.at(-1))+' ms';
      times.length=0;
      start=now;
    }
    const note=reduced.matches?'Reduce Motion · 10 fps limit':comparison?.status||
      (profile?'Target 30 fps · '+(profile.level?'Step '+profile.level:'Native'):'');
    const text=rate+'\n'+details.join(' · ')+(note?'\n'+note:'');
    if(label.textContent!==text)label.textContent=text;
  };
}

export class Stage {
  constructor(canvas,failed){
    this.canvas=canvas;
    // On iPad the canvas only receives the final full-screen image.
    // Depth and multisampling live on the lens targets that draw geometry.
    const context=canvas.getContext('webgl2',{alpha:false,antialias:!ipad,depth:!ipad,powerPreference:'high-performance'});
    if(!context)throw Error('WebGL 2 is unavailable');
    this.renderer=new T.WebGLRenderer({canvas,context});
    const debug=context.getExtension('WEBGL_debug_renderer_info');
    const device=debug?context.getParameter(debug.UNMASKED_RENDERER_WEBGL):'';
    if(ipad||!/swiftshader|llvmpipe|software/i.test(device)){
      const samples=context.getParameter(context.MAX_SAMPLES);
      // Keep multisampling on devices that only support it on RGBA8.
      const hdr=context.getExtension('EXT_color_buffer_float') &&
        context.getInternalformatParameter(context.RENDERBUFFER,context.RGBA16F,context.SAMPLES);
      const multi=Math.min(samples,4);
      this.lens=new Lens(multi,!!hdr && hdr.includes(multi),ipad);
    }
    const stats=new URL(location.href).searchParams.get('stats');
    if(stats==='1'||stats==='2')this.stats=frameStats(canvas,this.lens);
    if(stats==='2'&&this.lens)this.comparison=new StageComparison();
    this.camera=new T.PerspectiveCamera(31,1,.067,107);
    this.camera.layers.enable(1);
    this.visible=true;
    this.active=true;
    this.quality=1;this.fastWindows=0;this.refined=0;
    this.render=this.render.bind(this);
    this.draw=this.draw.bind(this);
    this.controls();
    // Read layout on resize instead of forcing a layout check at every
    // ProMotion refresh. Preserve the canvas's integer CSS dimensions.
    const resize=()=>{
      this.width=canvas.clientWidth;
      this.height=canvas.clientHeight;
      this.draw();
    };
    resize();
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([entry])=>{
      this.visible=entry.isIntersecting;
      this.draw();
    }).observe(canvas);
    document.addEventListener('visibilitychange',this.draw);
    reduced.addEventListener('change',this.draw);
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();
      this.active=false;failed('The 3D context was lost. The score is still available.');
    });
    canvas.addEventListener('webglcontextrestored',()=>{
      this.rig?.dispose();this.rig=null;
    });
  }
  preload(mode){
    // Start decoding during the outgoing music's fade. finishes caches
    // both pending requests and decoded maps for the subsequent connect.
    return finishes(mode==='synth');
  }
  connect(mode,player){
    const changed=player?.origin!==this.origin || this.player!==player;
    this.player=player;
    this.origin=player?.origin;
    if(!this.rig||this.mode!==mode){
      const previous=this.rig;
      this.mode=mode;
      this.quality=1;
      this.fastWindows=0;
      if(ipad&&this.lens&&!this.comparison)this.playback=new PlaybackQuality();
      const maps=this.preload(mode);
      const rig=this.rig=new Rig(mode==='synth');
      try{
        (rig.electronic?club:hall)(rig);
        rig.build(this.renderer,!!this.playback);
        // Keep the shared surface program alive across mode switches.
        if(previous)this.renderer.compile(rig.scene,this.camera);
      }finally{previous?.dispose();}
      maps.then(images=>{
        if(this.rig!==rig)return;
        applyFinishes(rig,images);
        rig.surfaces.capture(this.renderer,rig.scene,rig.shells);
        if(this.lens)this.lens.lastRig=null;
        this.draw();
      });
      this.director=new Director(this.camera,rig);
      if(this.comparison){
        this.comparison.restart();
        this.director.select('wide',player);
      }
      $('camera').replaceChildren(new Option('Auto camera','auto'),new Option('Full stage','wide'),
        ...Array.from(rig.shots.keys(),name=>new Option(name,name)));
      this.caption='';
      this.cameraMode();
    }else if(changed&&!this.director.manual){
      this.director.reset();
      this.cameraMode();
    }
    this.audioTime=undefined;
    if(this.lens)this.lens.lastRig=null;
    this.draw();
  }
  show(active){
    this.active=active;
    this.draw();
  }
  draw(){
    this.dirty=true;
    // A texture finishing its decode between input and the next frame
    // must not cancel or postpone the already scheduled camera move.
    if(this.active&&this.visible&&!document.hidden){
      this.raf??=requestAnimationFrame(this.render);
    }else{
      cancelAnimationFrame(this.raf);
      this.raf=null;
      this.audioTime=undefined;
    }
  }
  render(ms){
    this.raf=null;
    if(!this.active||!this.visible||document.hidden||!this.rig)return;
    const {canvas,renderer,camera,director,rig,player}=this;
    const running=player?.running&&player.ctx.state==='running';
    const still=reduced.matches;
    if(!this.dirty&&still&&running&&ms-this.last<100){
      this.raf=requestAnimationFrame(this.render);
      return;
    }
    const w=this.width,h=this.height;
    if(!w||!h)return;
    // Nothing moves while the music is paused. Spend a few more frames on
    // the same picture, so soft shadows and edges settle, and then stop.
    this.refined=this.dirty||running?0:this.refined+1;
    // The comparison keeps the same full-quality targets and mirrors
    // throughout both runs, even when a sample takes several seconds.
    if(this.playback||this.comparison||this.dirty||!running||still){
      this.frames=0;this.since=ms;
    }else if(++this.frames>=80&&ms-this.since>=1300){
      // Hysteresis avoids resizing whenever a single expensive frame lands.
      // Keep the same minimum observation time on 60 and 120 Hz displays.
      const avg=(ms-this.since)/this.frames;
      // Keep native pixels and the live mirrors unless the sustained
      // rate drops below about 33 fps. A steady 60 Hz can recover too.
      const floor=this.lens&&avg<=30?.8:.65;
      this.fastWindows=avg<17.5?this.fastWindows+1:0;
      if(avg>24&&this.quality>floor)this.quality=Math.max(floor,this.quality-.1);
      if(this.fastWindows>=3){this.quality=Math.min(1,this.quality+.05);this.fastWindows=0;}
      this.frames=0;this.since=ms;
    }
    camera.aspect=w/h;
    // Sample both clocks together. The animation callback's timestamp
    // can be several refresh intervals old when the GPU is busy.
    const now=performance.now(),audible=player?.now??0;
    const reset=this.audioTime===undefined;
    const time=running?motionTime(this.audioTime,audible,(now-this.sampledAt)*.001):audible;
    this.sampledAt=now;
    this.audioTime=running?time:undefined;
    if(!this.refined)director.frame(player,still,time);
    // The director chooses the lens angle, so this has to come after it.
    camera.updateProjectionMatrix();
    if(this.playback&&(reset||!running||still))this.playback.reset();
    const profile=running&&!still?this.playback?.frame(ms,director.shot):undefined;
    // Reduce supersampling first. Keep the canvas at native resolution
    // on high-DPI displays unless both the pixel and time budgets run out.
    const pixels=this.lens?Math.min(5800000,profile?.pixels??Infinity):2400000;
    const scale=Math.min(2,devicePixelRatio,Math.sqrt(pixels/(w*h)))*
      (this.lens?Math.min(1,this.quality/.78):this.quality);
    const width=Math.round(w*scale),height=Math.round(h*scale);
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    // If the maps arrived before the first frame, their capture already
    // includes the room. Only build a temporary probe on a slower load.
    if(!rig.surfaces.uniforms.room.value)rig.surfaces.capture(renderer,rig.scene);
    rig.surfaces.uniforms.viewHeight.value=height;
    const shot=director.caption(player);
    if(this.caption!==shot){
      $('shot').textContent=this.caption=shot;
      $('shot').hidden=director.mode!=='auto'||!!director.manual;
    }
    if(!this.refined){
      rig.perform(player,time,still);
    }
    const focus=director.shot.tracks?director.last.distance:0;
    if(this.comparison){
      this.comparison.frame(now,running&&!still,reset,width,height,director.mode==='wide'&&!director.manual);
      // Exercise both shaders while the opening still settles, before play.
      this.lens.singlePass=!still&&this.comparison.singlePass&&(running||this.refined!==1);
    }
    if(this.lens)this.lens.draw(renderer,rig,camera,focus,width,height,running&&!still,
      director.shot,this.quality,director.last.aperture,this.refined,profile);
    else{
      rig.surfaces.uniforms.reflectionStrength.value=0;
      renderer.render(rig.scene,camera);
    }
    this.dirty=false;
    this.last=ms;
    this.stats?.(now,running,reset,this.comparison,profile);
    if(running||this.lens&&this.refined<32)this.raf=requestAnimationFrame(this.render);
  }
  cameraMode(){
    const manual=!!this.director.manual;
    $('camera').value=manual?'':this.director.mode;
    $('camera-name').textContent=manual?'Free orbit':$('camera').selectedOptions[0].text;
    $('home').hidden=!manual && this.director.mode==='auto';
    $('cut').hidden=manual||this.director.mode!=='auto';
    $('shot').hidden=manual||this.director.mode!=='auto';
  }
  controls(){
    const canvas=this.canvas;
    const select=mode=>{
      this.director.select(mode,this.player);
      this.cameraMode();this.draw();
    };
    $('camera').onchange=e=>select(e.target.value);
    $('home').onclick=()=>select('auto');
    $('cut').onclick=()=>{
      if(this.player)this.director.cut(this.player,true);
      else{
        const shots=[...this.rig.shots.values()];
        this.director.shot=shots[(shots.indexOf(this.director.shot)+1)%shots.length];
      }
      this.draw();
    };
    const orbit=(x,y,zoom=1)=>{
      this.director.orbit(x,y,zoom);
      this.cameraMode();this.draw();
    };
    const pointers=new Map();
    const span=()=>{
      const [a,b]=pointers.values();
      return a&&b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):1;
    };
    canvas.onpointerdown=e=>{
      if(!this.director?.last)return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    };
    canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
    canvas.onpointermove=e=>{
      const p=pointers.get(e.pointerId);
      if(!p)return;
      const before=span(),x=e.clientX-p.x,y=e.clientY-p.y;
      p.x=e.clientX;p.y=e.clientY;
      if(pointers.size===2)orbit(0,0,before/span());
      else if(x||y)orbit(x*.005,y*.004);
    };
    canvas.ondblclick=()=>select('auto');
    canvas.onwheel=e=>{
      if(!this.director?.last||(!e.ctrlKey&&!document.body.classList.contains('focus')&&!document.fullscreenElement))return;
      e.preventDefault();orbit(0,0,Math.exp(clamp(e.deltaY,-150,150)*.002));
    };
    canvas.onkeydown=e=>{
      const motion={ArrowLeft:[.11,0],ArrowRight:[-.11,0],ArrowUp:[0,.08],
        ArrowDown:[0,-.08],'+':[0,0,.91],'=':[0,0,.91],'-':[0,0,1.1]}[e.key];
      if(motion){orbit(...motion);e.preventDefault();}
    };
  }
}
