// All inputs are sounding MIDI pitches. The first six digits run from the
// left index to the right ring finger. Additional key names identify
// separate levers on the specific instrument, including the thumb keys.
const charts=new Map();
function wind(track,first,rows){
  const byPitch=new Map(),controls=new Set();
  for(const [i,entry] of rows.trim().split(/\s+/).entries()){
    const [holes,...keys]=entry.split('.');
    const fingers=Array.from(holes,h=>Number(h)*.25);
    for(const key of keys)controls.add(key);
    byPitch.set(first+i,{fingers,keys});
  }
  charts.set(track,{byPitch,controls});
}
// 4 = fully closed. Intermediate values specify partial venting.
// C flute with a C foot. E-flat lever is normally held for balance.
wind('flutes',60,`
444444.T.C 444444.T.Cs 444444.T 444444.T.Eb 444440.T.Eb 444400.T.Eb
444004.T.Eb 444000.T.Eb 444000.T.Ab.Eb 440000.T.Eb 400400.T.Eb 400000.B.Eb
400000.Eb 000000.Eb 044444.T 044444.T.Eb 444440.T.Eb 444400.T.Eb
444004.T.Eb 444000.T.Eb 444000.T.Ab.Eb 440000.T.Eb 400400.T.Eb 400000.B.Eb
400000.Eb 000000.Eb 044000.T.Eb 444444.T.Ab.Eb 440440.T.Eb 404400.T.Eb
404004.B.Eb 444000.Eb 044000.Ab.Eb 040400.T.Eb 000400.T.D 404000.B.Ds`);
// B-flat Boehm clarinet. Written E3 sounds D3. The register vent
// raises the pitch a twelfth, not an octave.
const chalumeau=`444444.T.E 444444.T.F 444444.T.Fs 444444.T
444444.T.Ab 444440.T 444400.T 444040.T 444000.T 444000.T.Cs
440000.T 440000.T.Tr 400000.T 000000.T`.split(/\s+/);
wind('clarinets',50,[...chalumeau,'400000','000000','000000.Gs','000000.A','000000.R.A',
  ...chalumeau.map(f=>f+'.R'),'044440.T.R','044400.T.R.Ab','044400.T.R.B.Ab',
  '044000.T.R.Ab','044000.T.R.Ab.Cs','040000.T.R.Ab','040440.T.R.Ab'].join(' '));
// Conservatoire oboe. Half-hole D-flat through E-flat, then octave vents.
wind('oboe',58,`
444444.Bb.C 444444.B.C 444444.C 444444.Cs 444444 444444.Eb
444440 444440.F 444400 444000 444000.Ab 440000 440400 400000 400400
244444.Cs 244444 244444.Eb 444440.I 444440.I.F 444400.I 444000.I 444000.I.Ab
440000.II 440400.II 400000.II 400400.II 044400.C 244040.C 244044.B 244044.I.Ab.Eb 240044.I.Ab.Eb`);
// German bassoon. W is the whisper key, V is the low right thumb E.
wind('bassoons',34,`
444444.Bb.B.C.D.V.F 444444.B.C.D.V.F 444444.C.D.V.F 444444.C.D.Cs.V.F
444444.D.V.F 444444.D.Eb.V.F 444444.W.V.F 444444.W.F 444444.W.Fs.F
444444.W 444444.W.Ab 444440.W 444440.W.Rb 444400.W 444000.W
444000.W.D.Cs 440000.W 404000.W 400000.W 000000.W
144444.W.Fs.F 244444.W.Eb 344444.W.Ab 444440 444440.Rb 444400
444000 444000.D.Cs 440000 440444 404444.Eb 404440.Eb
044440.Eb.Rb 244400.W.Eb.F 344004.W.Eb 444004.A.Cs.Eb 444440.A.Cs.Eb.F`);
export const woodwind=(track,pitch)=>charts.get(track)?.byPitch.get(pitch);
export const auxiliaryKeys=track=>[...charts.get(track).controls];

// First usable open harmonic, in concert pitch, followed by intervals
// to higher playable partials. Avoid the flat seventh harmonic.
const fundamentals={Trumpets:58,Trombones:46,Tuba:34,Horns:41};
const intervals=[0,7,12,16,19,24,26,28,29,31,33,35,36];
const valves=[[],[2],[1],[1,2],[2,3],[1,3],[1,2,3]];
export function brass(type,pitch){
  const thumb=type==='Horns'&&pitch>=53;
  const fundamental=thumb?46:fundamentals[type];
  const interval=intervals.find(i=>i+fundamental>=pitch);
  const drop=fundamental+interval-pitch;
  if(drop<0||drop>6||!Number.isFinite(drop))return null;
  const pressed=type==='Tuba'&&drop>=5?(drop===5?[4]:[2,4]):valves[drop];
  // A slide lengthens both legs. The tubing required per semitone
  // increases as the outer slide extends.
  return {thumb,pressed,position:drop+1,extension:(2**(drop/12)-1)/(Math.SQRT2-1)};
}

export const tuning={Violins:[55,62,69,76],Violas:[48,55,62,69],
  Cellos:[36,43,50,57],'Double basses':[28,33,38,43]};
export function stoppedString(type,pitch){
  const open=tuning[type];
  const lane=open.findLastIndex(p=>p<=pitch);
  if(lane<0)return null;
  const steps=pitch-open[lane];
  // Choose positions according to the hand span of each instrument.
  const span=type==='Double basses'?[1,2,4]:type==='Cellos'?[1,2,3,4]:[1,1,2,2,3,3,4];
  const shift=Math.max(0,steps-span.length);
  const finger=steps?span[steps-shift-1]:0;
  return {lane,finger,shift,steps,length:2**(-steps/12)};
}
