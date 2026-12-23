import { voiceBuffer } from './synth-voices.js';
import { makeDrum } from './synth-kit.js';

// The same generators run here and in the synchronous playback fallback.
// Workers have no AudioContext, so render directly into transferable PCM.
const bank={
  createBuffer(numberOfChannels,length,rate){
    const channels=Array.from({length:numberOfChannels},()=>new Float32Array(length));
    return {channels,numberOfChannels,rate,getChannelData:i=>channels[i]};
  }
};

let material;
self.onmessage=({data})=>{
  if('material' in data){
    material=data.material;
    return;
  }
  const {id,kind,key,voice}=data;
  const {channels,rate}=(voice?voiceBuffer:makeDrum)(bank,kind,key,material);
  self.postMessage({id,channels,rate},channels.map(c=>c.buffer));
};
