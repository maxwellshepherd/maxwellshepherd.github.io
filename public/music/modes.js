import { Composer } from './composer.js';
import { Engine } from './engine.js';
import { SynthComposer } from './synth-score.js';
import { SynthEngine } from './synth-engine.js';

export function composerFor(mode,seed) {
  return mode==='synth'?new SynthComposer(seed):new Composer(seed);
}

export function engineFor(mode,ctx,seed) {
  return mode==='synth'?new SynthEngine(ctx,{seed}):new Engine(ctx,{seed});
}
