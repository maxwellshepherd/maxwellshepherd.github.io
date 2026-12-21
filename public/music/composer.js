// Threshold. Plan the form and recurring material once, then write, voice
// and time each new phrase in the context of the one that precedes it.
import { answerPhrase, approachCadence, bassPath, figurePitch, joinOctaves, motifEcho, ornamentLine, raiseCrest, shapeLine, spreadChord } from './part-writing.js';
import { phraseShape } from './phrasing.js';
import { writeTheme, singTheme, pendulumReturn, singingAnswer } from './orchestral-theme.js';

export const PCN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const SHARP_KEYS = new Set([2,4,7,9,11,6,1]);
export const spell = (p, tonic) => (SHARP_KEYS.has(tonic)
  ? ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
  : ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'])[p];
const recentHeight = (p,end,t,anchor) => end>t-2.5 && p!==null ? p : anchor-2;
const endingTarget = (P,S,kind,start) => S.role==='coda' ? P.anchor-7 :
  S.role==='build' ? Math.round((P.anchor+start)*.5)+3 : kind==='ante' ? start+2 : start-2;
function spelling(p,tonic,mode) {
  if (!mode) return spell(p,tonic);
  const majorOf={ionian:0,dorian:10,phrygian:8,lydian:7,mixolydian:5,aeolian:3};
  const parent=(tonic+majorOf[mode])%12;
  return spell(p,[7,2,9,4,11,6].includes(parent)?7:0);
}
const questionBreath = kind => kind==='ante'?.42:kind==='final'?.56:.28;

// ---------------------------------------------------------------------------
// theory primitives
// ---------------------------------------------------------------------------
export const MODES = {
  aeolian: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
  ionian: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10],
};
const MINORISH = new Set(['aeolian', 'dorian', 'phrygian']);
const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'];
const QN = { m: 'm', M: '', sus4: 'sus4', sus2: 'sus2', m9: 'm(add9)', add9: 'add9', maj7: 'maj7', m7: 'm7', '7sus': '7sus4', 7: '7' };
const QI = { m: [0, 3, 7], M: [0, 4, 7], sus4: [0, 5, 7], sus2: [0, 2, 7], m9: [0, 3, 7, 2], add9: [0, 4, 7, 2], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], '7sus': [0, 5, 7, 10], 7: [0, 4, 7, 10] };
// a degree is usable when its triad has a perfect fifth in the mode (no diminished chords in this idiom)
const usableDeg = (mode, d) => { const sc = MODES[mode]; return (sc[(d + 4) % 7] - sc[d] + 12) % 12 === 7; };
// when a planned degree has no usable triad in the current mode, the nearest functional substitute
const fallbackDeg = (mode, d) => { for (const x of [d, (d + 5) % 7, (d + 2) % 7, (d + 4) % 7, 0]) if (usableDeg(mode, x)) return x; return 0; };

function mkChord(tonic, mode, deg, color = 'plain', bassPc = null, forceMajor = false) {
  const sc = MODES[mode];
  const root = (tonic + sc[deg]) % 12;
  const third = (sc[(deg + 2) % 7] - sc[deg] + 12) % 12;
  const fifth = (sc[(deg + 4) % 7] - sc[deg] + 12) % 12;
  const second = (sc[(deg + 1) % 7] - sc[deg] + 12) % 12, fourth = (sc[(deg + 3) % 7] - sc[deg] + 12) % 12, seventh = (sc[(deg + 6) % 7] - sc[deg] + 12) % 12;
  let q = third === 3 ? 'm' : 'M';
  if (forceMajor) q = 'M';                     // explicit borrowing (major V): a deliberate, logged choice
  else if (fifth !== 7) q = fourth === 5 ? 'sus4' : 'sus2';   // only reached if a caller ignores usableDeg
  // colours are drawn from the mode itself, so they never add notes outside it
  if (!forceMajor) {
    if (color === 'add9' && second === 2) q = q === 'm' ? 'm9' : q === 'M' ? 'add9' : q;
    else if (color === 'seventh') q = q === 'm' && seventh === 10 ? 'm7' : q === 'M' && seventh === 11 ? 'maj7' : q === 'M' && seventh === 10 ? '7' : q;
    else if (color === 'sus' && fourth === 5 && fifth === 7) q = 'sus4';
  }
  const pcs = QI[q].map((x) => (root + x) % 12);
  const bass = bassPc ?? root;
  const num = (q === 'm' || q === 'm9' || q === 'm7' ? ROMAN[deg] : ROMAN[deg].toUpperCase());
  const flat = (MODES.ionian[deg] - sc[deg]) > 0 ? 'b' : (sc[deg] - MODES.ionian[deg]) > 0 ? '#' : '';
  const FEEL = ['home', 'a gentle step away', 'bright relief', 'darker, longing', 'tension that wants to resolve', 'warm and wistful', 'rising, hopeful'];
  return { root, q, pcs, bass, deg, num: flat + num, feel: FEEL[deg], scale: mode, tonic,
    name: spelling(root,tonic,forceMajor?'ionian':mode) + QN[q] + (bass !== root ? '/' + spelling(bass,tonic,mode) : '') };
}
const withBass = (ch, pc) => ({ ...ch, bass: pc, name: ch.name.split('/')[0] + (pc !== ch.root ? '/' + spelling(pc,ch.tonic,ch.scale) : '') });
const midiOfPc = (pc, lo, hi) => { for (let p = lo; p <= hi; p++) if (((p % 12) + 12) % 12 === pc) return p; return lo; };
const bassNote = (ch, lo, hi) => midiOfPc(ch.bass, lo, hi);
const pcDist = (a, b) => { const d = ((a - b) % 12 + 12) % 12; return Math.min(d, 12 - d); };
function* combos(arr, k, start = 0, acc = []) {
  if (acc.length === k) { yield acc.slice(); return; }
  for (let i = start; i < arr.length; i++) { acc.push(arr[i]); yield* combos(arr, k, i + 1, acc); acc.pop(); }
}
function voicing(ch, nv, lo, hi, prev, occupied = null) {
  const pcs = ch.pcs;
  let cands = [];
  for (let h = hi; cands.length < nv; h += 3) { cands = []; for (let p = lo; p <= h; p++) if (pcs.includes(p % 12)) cands.push(p); }
  if (cands.length > 12) cands = cands.slice(0, 12);
  let best = null, bc = Infinity;
  for (const cmb of combos(cands, nv)) {
    let c = 0;
    const got = new Set(cmb.map((p) => p % 12));
    for (let i = 0; i < 2; i++) if (!got.has(pcs[i])) c += 6;
    if (pcs.length > 3 && !got.has(pcs[3])) c += 1.5;
    if (!got.has(pcs[2])) c += 1;
    if (cmb.filter((p) => p % 12 === pcs[1]).length > 1) c += 2.5;
    for (let i = 0; i + 1 < cmb.length; i++) {
      const iv = cmb[i + 1] - cmb[i];
      if (iv < 3 && cmb[i] < 60) c += 4;
      if (iv < 2) c += 3;
      if (iv > 9) c += (iv - 9) * 0.6;
    }
    if (prev) { const sp = [...prev].sort((a, b) => a - b); for (let i = 0; i < Math.min(sp.length, cmb.length); i++) c += 0.35 * Math.abs(cmb[i] - sp[i]); }
    else c += 0.05 * Math.abs(cmb.reduce((a, b) => a + b, 0) / nv - (lo + hi) / 2);
    if (occupied) {                       // other layers already sounding this chord: avoid unisons, complete the chord between us
      for (const p of cmb) if (occupied.has(p)) c += 2.5;
      const all = new Set([...occupied].map((p) => p % 12)); for (const p of cmb) all.add(p % 12);
      for (const pc of pcs) if (!all.has(pc)) c += 1.2;
    }
    if (c < bc) { bc = c; best = cmb; }
  }
  return best;
}
function chordTones(ch, lo, n = 5) {
  const t = []; for (let p = lo; t.length < n && p < lo + 36; p++) if (ch.pcs.includes(p % 12)) t.push(p);
  return t;
}
// scale-step walking in the current mode
function scaleStep(p, steps, tonic, mode) {
  const sc = MODES[mode];
  const inScale = (x) => sc.includes(((x - tonic) % 12 + 12) % 12);
  let q = p;
  while (!inScale(q)) q--;
  const dir = Math.sign(steps);
  for (let i = 0; i < Math.abs(steps); i++) { q += dir; while (!inScale(q)) q += dir; }
  return q;
}
const nearestChordTone = (p, ch, maxd = 4) => { let best = p, bd = 99; for (let q = p - maxd; q <= p + maxd; q++) if (ch.pcs.includes(((q % 12) + 12) % 12) && Math.abs(q - p) < bd) { bd = Math.abs(q - p); best = q; } return best; };
// nearest note whose pitch class is in a given set, with a bias toward preferred classes (cadences land on the root)
const nearestOf = (p, pcs, prefer, maxd = 6) => { let best = p, bd = 99; for (let q = p - maxd; q <= p + maxd; q++) { const pc = ((q % 12) + 12) % 12; if (!pcs.includes(pc)) continue; const d = Math.abs(q - p) - (prefer.includes(pc) ? 1.5 : 0); if (d < bd) { bd = d; best = q; } } return best; };
// degree arithmetic (diatonic steps from the tonic): nearest degree that is a chord tone of the chord on degree c
const nearestDegTone = (deg, c) => { let best = deg, bd = 99; for (let d = deg - 3; d <= deg + 3; d++) if ([0, 2, 4].includes(((d - c) % 7 + 7) % 7) && Math.abs(d - deg) < bd) { bd = Math.abs(d - deg); best = d; } return best; };

// ---------------------------------------------------------------------------
// grammar tables (weights, not scripts)
// ---------------------------------------------------------------------------
const CHORD_GRAPH = {        // degree -> {degree: weight}; film-minor bias toward VI-VII-i, plagal motion and falling thirds
  0: { 5: 3, 3: 2.5, 6: 2, 2: 1.5, 4: 1.5, 1: 0.5 },
  1: { 4: 3, 6: 1.5, 0: 1, 3: 1 },
  2: { 6: 2.5, 5: 2.5, 3: 2, 0: 1 },
  3: { 0: 2.5, 4: 2.5, 5: 1.5, 6: 2, 1: 0.5 },
  4: { 0: 3.5, 5: 2.5, 3: 0.4, 2: 0.7 },
  5: { 6: 3, 3: 2.5, 2: 1.5, 0: 1.5, 4: 1 },
  6: { 0: 3.5, 2: 2, 5: 1.5, 3: 1 },
};
// each mode leans on its signature chords: Lydian's major II, Mixolydian's flat VII, Dorian's major IV,
// Phrygian's flat II, Aeolian's VI-VII-i
const MODE_FLAVOR = {
  lydian: { 0: { 1: 5 }, 5: { 1: 2.5 }, 1: { 0: 4, 4: 1.5 } }, mixolydian: { 0: { 6: 4 }, 6: { 0: 3.5, 3: 1.5 }, 3: { 6: 2 } }, dorian: { 0: { 3: 4 }, 3: { 0: 3.5 }, 1: { 3: 2 } },
  phrygian: { 0: { 1: 5 }, 5: { 1: 2.5 }, 1: { 0: 4.5 } }, aeolian: { 5: { 6: 3.5 }, 6: { 0: 4 } }, ionian: { 0: { 1: 2.5 }, 5: { 1: 3 }, 3: { 4: 3 }, 1: { 4: 3.5 } },
};
const graphFor = (mode, cur) => { const g = { ...CHORD_GRAPH[cur] }; const f = (MODE_FLAVOR[mode] || {})[cur]; if (f) for (const [k, w] of Object.entries(f)) g[k] = Math.max(g[k] || 0, w); return g; };
const ROLES = {
  emerge:    { e: [0.1, 0.2],  len: [[4, 2], [6, 2], [8, 1]], hr: [[2, 2], [1, 1]] },
  pulse:     { e: [0.28, 0.38], len: [[8, 3], [12, 1]], hr: [[2, 3], [1, 1]] },
  song:      { e: [0.3, 0.45], len: [[8, 2], [12, 1], [16, 1]], hr: [[2, 3], [1, 2]] },
  shadow:    { e: [0.3, 0.44], len: [[6, 1], [8, 2]], hr: [[1, 2], [2, 1]] },
  still:     { e: [0.18, 0.24], len: [[4, 1], [8, 1]], hr: [[2, 2], [4, 1]] },
  build:     { e: [0.45, 0.8], len: [[8, 2], [12, 2], [16, 1]], hr: [[1, 2], [2, 2]] },
  breath:    { e: [0.38, 0.66], len: [[2, 1], [4, 2]], hr: [[1, 1]] },
  arrival:   { e: [0.86, 1.0], len: [[8, 2], [12, 1], [16, 1]], hr: [[2, 3], [1, 1]] },
  afterglow: { e: [0.6, 0.42], len: [[4, 1], [8, 1]], hr: [[2, 2]] },
  coda:      { e: [0.22, 0.07], len: [[6, 1], [8, 1]], hr: [[1, 1], [2, 1]] },
};
// Arc grammars: the whole piece is planned before it starts. Slots may be optional (opt) or offer several roles;
// 'theme' marks where the theme is stated in full, returns at the climax (tutti), comes back quietly (reprise)
// or is echoed by its closing phrase (echo). 'main' is the climax, placed where the arc wants its peak.
const ARCS = {
  dialogue: {w: 1.65, peak: .64, name: 'two soloists trade an eight-bar melody', slots: [
    {r:[['emerge',3],['still',1]]},
    {r:[['song',1]],theme:'full'},
    {r:[['pulse',1]]},
    {r:[['still',2],['shadow',1]],opt:.68},
    {r:[['build',1]]},
    {r:[['arrival',1]],theme:'tutti',main:true,es:.72},
    {r:[['afterglow',1]],opt:.7,es:.74},
    {r:[['coda',1]],theme:'echo'},
  ]},
  ground: {w: 1.3, peak: .65, name: 'variations over a four-bar bass line', slots: [
    {r:[['pulse',1]],ground:true},
    {r:[['song',1]],theme:'full'},
    {r:[['pulse',1]],ground:true},
    {r:[['shadow',1],['still',1]],opt:.66},
    {r:[['build',1]],ground:true},
    {r:[['arrival',1]],theme:'tutti',main:true},
    {r:[['afterglow',1],['still',1]],opt:.55},
    {r:[['coda',1]],theme:'echo'},
  ]},
  single: { w: 3, peak: 0.63, name: 'one long rise to a single climax', slots: [
    { r: [['emerge', 3], ['still', 1]] },
    { r: [['pulse', 2], ['shadow', 1.5]], opt: 0.7 },
    { r: [['song', 1]], theme: 'full' },
    { r: [['shadow', 2], ['pulse', 1.5], ['still', 1]], opt: 0.5 },
    { r: [['song', 1.5], ['pulse', 1]], opt: 0.4 },
    { r: [['build', 1]] },
    { r: [['breath', 1]], opt: 0.45 },
    { r: [['arrival', 1]], theme: 'tutti', main: true },
    { r: [['afterglow', 2], ['still', 1]], opt: 0.6 },
    { r: [['coda', 1]], theme: 'echo' },
  ] },
  waves: { w: 2, peak: 0.68, name: 'two waves, the second higher', slots: [
    { r: [['emerge', 3], ['pulse', 1]] },
    { r: [['song', 1]], theme: 'full' },
    { r: [['build', 1]] },
    { r: [['arrival', 1]], theme: 'tutti', es: 0.88 },
    { r: [['still', 2], ['afterglow', 1.5]] },
    { r: [['shadow', 2], ['pulse', 1]], opt: 0.6 },
    { r: [['build', 1]] },
    { r: [['breath', 1]], opt: 0.6 },
    { r: [['arrival', 1]], theme: 'tutti', main: true, lift: 0.6 },
    { r: [['coda', 1]], theme: 'echo' },
  ] },
  slowburn: { w: 1.5, peak: 0.68, name: 'a slow burn, the theme held back for the climax', slots: [
    { r: [['emerge', 2], ['still', 1]] },
    { r: [['pulse', 2], ['shadow', 1]] },
    { r: [['song', 1]], opt: 0.4 },
    { r: [['shadow', 1.5], ['pulse', 1]], opt: 0.6 },
    { r: [['build', 1]] },
    { r: [['build', 1]], opt: 0.4 },
    { r: [['breath', 1]], opt: 0.5 },
    { r: [['arrival', 1]], theme: 'tutti', main: true },
    { r: [['afterglow', 1]], theme: 'echo' },
    { r: [['coda', 1]] },
  ] },
  arch: { w: 1.5, peak: 0.5, name: 'an arch that returns to where it began', slots: [
    { r: [['still', 1.5], ['emerge', 2]] },
    { r: [['song', 1]], theme: 'full' },
    { r: [['pulse', 1.5], ['shadow', 1]], opt: 0.5 },
    { r: [['build', 1]] },
    { r: [['arrival', 1]], theme: 'tutti', main: true },
    { r: [['afterglow', 1]] },
    { r: [['shadow', 1], ['still', 1]], opt: 0.4 },
    { r: [['song', 1]], theme: 'reprise', es: 0.8 },
    { r: [['coda', 1]], theme: 'echo' },
  ] },
};
// the theme's harmony: a question that ends away from home and an answer that comes home
const THEME_ANTE = [[[0, 5, 2, 6], 2.5], [[0, 5, 3, 4], 2.5], [[0, 3, 5, 4], 1.5], [[0, 6, 5, 4], 1.5], [[5, 3, 0, 4], 1]];
const THEME_CONS = [[[0, 5, 4, 0], 2], [[0, 3, 4, 0], 2], [[5, 6, 0, 0], 2], [[0, 5, 3, 0], 1.5], [[3, 4, 5, 0], 1]];
// how a section of N bars is cut into phrases (hypermeter). Lyrical roles prefer regular periods.
const PLANS = {
  2: [[[2], 1]], 4: [[[4], 3], [[2, 2], 1]], 6: [[[3, 3], 2], [[2, 4], 1.5], [[4, 2], 1], [[2, 2, 2], 0.7]],
  8: [[[4, 4], 4], [[2, 2, 4], 1.2], [[4, 2, 2], 0.8], [[3, 3, 2], 1], [[2, 3, 3], 0.6]],
  12: [[[4, 4, 4], 3], [[6, 6], 1], [[4, 4, 2, 2], 0.8], [[3, 3, 3, 3], 0.8], [[4, 2, 2, 4], 0.7]],
  16: [[[4, 4, 4, 4], 3], [[6, 6, 4], 0.8], [[4, 4, 2, 2, 4], 1], [[3, 3, 2, 4, 4], 0.6]],
};
const LYRICAL = new Set(['song', 'arrival', 'afterglow', 'still', 'coda', 'emerge']);
const GENTLE = new Set(['emerge', 'still', 'shadow', 'pulse']);
const QUIET = new Set(['emerge', 'still', 'afterglow', 'coda']);
// phrase-level dynamic hairpin amplitude, per role
const HAIR = { song: 0.12, afterglow: 0.1, arrival: 0.08, still: 0.04, emerge: 0.06, pulse: 0.05, build: 0.04, shadow: 0.08, coda: 0.08, breath: 0 };
// how much the last beat of a phrase lengthens (agogic breath), per role
const BREATH = { song: 1.06, afterglow: 1.07, still: 1.05, coda: 1.08, emerge: 1.04, shadow: 1.04, pulse: 1.02, build: 1.015, arrival: 1.03, breath: 1 };
const RUBATO = new Set(['song', 'still', 'afterglow', 'coda', 'emerge', 'shadow']);
const SUS_P = { song: 0.4, still: 0.4, afterglow: 0.4, coda: 0.45, emerge: 0.3, shadow: 0.25, pulse: 0.15, build: 0.15, arrival: 0.1, breath: 0 };
// chance a free chord takes a borrowed or chromatic colour, and that a bass line walks through an inversion, per role
const COLOR_P = { song: 0.4, arrival: 0.4, afterglow: 0.4, build: 0.35, still: 0.3, shadow: 0.3, coda: 0.3, pulse: 0.2, emerge: 0.15, breath: 0.2 };
const INV_P = { song: 0.45, afterglow: 0.45, still: 0.4, coda: 0.4, arrival: 0.3, build: 0.25, shadow: 0.3, pulse: 0.2, emerge: 0.25, breath: 0 };
const OST_CONTOURS = { up: [0, 1, 2, 3], updown: [0, 1, 2, 1], pendulum: [0, 2, 1, 3], broken: [0, 2, 1, 2], fifths: [0, 1], rising3: [0, 1, 2], turn: [1, 0, 1, 2], arpdown: [3, 2, 1, 0] };
const GROUPINGS = { 8: [[3, 3, 2], [3, 2, 3], [2, 3, 3], [2, 2, 2, 2], [4, 4], [3, 3, 1, 1]], 6: [[3, 3], [2, 2, 2], [4, 2]], 16: [[3, 3, 2, 3, 3, 2], [3, 3, 3, 3, 4], [4, 4, 4, 4], [3, 3, 2, 2, 3, 3]], 12: [[3, 3, 3, 3], [6, 6], [4, 4, 4]], 9: [[3, 3, 3]] };
// instruments per arranger role: [track, weight, minEnergy, maxEnergy, register]
const CAND = {
  pad: [['vla_pad', 3, 0.15, 1, [53, 66]], ['vln_pad', 2.5, 0.3, 1, [69, 82]], ['horns_chords', 2, 0.3, 1, [46, 60]], ['organ_soft', 1.6, 0.1, 0.6, [57, 70]],
    ['organ', 1.4, 0.5, 1, [62, 74]], ['trombones', 1.4, 0.6, 1, [41, 62]], ['vln_trem', 1, 0.28, 0.75, [67, 79]], ['vln_high', 1.6, 0, 0.32, [76, 88]], ['~pad', 1.2, 0.1, 1, [50, 64]]],
  ost: [['piano', 3.2, 0.1, 1, 57], ['clarinets', 2, 0.25, 1, 57], ['vla_spic', 2, 0.36, 1, 55], ['vln_spic', 1.6, 0.48, 1, 66], ['harp', 1.8, 0.1, 1, 57],
    ['marimba', 1.6, 0.15, 0.9, 57], ['flutes', 1.1, 0.55, 1, 74], ['organ_arp', 1, 0.62, 1, 74], ['glock', 0.8, 0.1, 0.6, 79], ['vln_pizz', 1.1, 0.15, 0.55, 62]],
  mel: [['vln_theme', 3, 0.2, 1, 0], ['vc_theme', 2, 0.2, 1, -12], ['horns', 2, 0.42, 1, -12], ['trumpets', 1, 0.76, 1, 0], ['oboe', 1.6, 0.15, 0.62, 0],
    ['piano_mel', 1.4, 0, 0.45, 0], ['flutes', 0.9, 0.3, 0.8, 0], ['clarinets', 0.8, 0.2, 0.6, -12], ['bassoons', 0.8, 0.1, 0.55, -12]],
  bass: [['sustain', 3, 0, 1], ['pedal', 1.6, 0, 0.7], ['pulse', 2.2, 0.35, 1], ['octaves', 1.6, 0.2, 1], ['pizz', 1, 0.15, 0.55]],
};
// comfortable writing ranges (sounding MIDI) for melodic and figurative parts
const RANGE = { vln_theme: [55, 88], vc_theme: [38, 72], horns: [41, 74], trumpets: [55, 82], oboe: [60, 86], piano_mel: [48, 88], flutes: [62, 93], clarinets: [50, 86], bassoons: [36, 67],
  piano: [36, 88], vla_spic: [48, 82], vln_spic: [55, 88], harp: [36, 96], marimba: [45, 93], organ_arp: [48, 84], glock: [79, 105], vln_pizz: [55, 86] };
const fold = (tr, p, slack = 0) => { const r = RANGE[tr]; if (!r) return p; while (p > r[1] + slack) p -= 12; while (p < r[0] - slack) p += 12; return p; };
// the octave shift that fits a whole line into an instrument's range (lines move as a unit, not note by note)
const fitShift = (tr, ps) => { const r = RANGE[tr]; if (!r || !ps.length) return 0; const lo = Math.min(...ps), hi = Math.max(...ps); let sh = 0;
  while (hi + sh > r[1] && lo + sh - 12 >= r[0] - 3) sh -= 12; while (lo + sh < r[0] && hi + sh + 12 <= r[1] + 3) sh += 12; return sh; };
const pcOf = (p) => ((p % 12) + 12) % 12;
const PAD_TRACKS = new Set(['vla_pad', 'vln_pad', 'horns_chords', 'organ_soft', 'organ', 'trombones', 'vln_trem', 'vln_high']);
// how the theme is doubled when the full orchestra brings it back: [pair, weight, label, min energy]
const DOUBLINGS = [[['vln_theme', 'vc_theme'], 3, 'violins and cellos in octaves', 0], [['horns', 'vln_theme'], 2.5, 'horns with the violins', 0.42],
  [['trumpets', 'vc_theme'], 1.4, 'trumpets over the cellos', 0.76], [['vln_theme', 'horns'], 2, 'violins over the horns', 0.42]];
const BASS_TRACK = { sustain: 'basses', pedal: 'organ_pedal', pulse: 'vc_spic', octaves: 'piano_low', pizz: 'vc_pizz' };
const ROLE_NAME = { ost: 'Ostinato', mel: 'Melody', pad: 'Harmony', bass: 'Bass' };
const DEV_OPS = {
  song: { repeat: 3, sequence: 3, answer: 2, ornament: 1.5, fragment: 1, return: 0.5 },
  pulse: { repeat: 2, sequence: 2, fragment: 2, answer: 1 },
  build: { sequence: 3.5, fragment: 2.5, repeat: 1.5, climb: 2.5 },
  arrival: { repeat: 3, augment: 2.5, climb: 2, sequence: 1.5, return: 2 },
  afterglow: { augment: 3, answer: 2, repeat: 1.5, return: 2 },
  shadow: { invert: 3, fragment: 2, sequence: 1 },
  emerge: { fragment: 3, augment: 2, repeat: 1 },
  still: { augment: 2, invert: 1.5, fragment: 2 },
  coda: { augment: 3, fragment: 2, answer: 2, return: 2.5 },
  breath: { fragment: 3, climb: 2 },
};
const pretty = (tr) => ({ vla_pad: 'violas', vln_pad: 'violins', horns_chords: 'horn choir', organ_soft: 'soft organ', organ: 'full organ', trombones: 'trombones', vln_trem: 'tremolo violins',
  vln_high: 'high violins', '~pad': 'synth pad', piano: 'piano', clarinets: 'clarinets', vla_spic: 'viola spiccato', vln_spic: 'violin spiccato', harp: 'harp', marimba: 'marimba',
  flutes: 'flutes', organ_arp: 'organ arpeggio', glock: 'glockenspiel', vln_pizz: 'violin pizzicato', vln_theme: 'violins', vc_theme: 'cellos', horns: 'horns', trumpets: 'trumpets',
  oboe: 'oboe', piano_mel: 'piano', bassoons: 'bassoons', sustain: 'sustained basses', pedal: 'organ pedal', pulse: 'cello pulse', octaves: 'piano octaves', pizz: 'cello pizzicato' }[tr] || tr);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---------------------------------------------------------------------------
export class Composer {
  constructor(seed) {
    let s = seed >>> 0 || 1;
    this.rng = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // Ornaments and key areas draw from their own source, so refining them
    // never disturbs the form, tempo or casting of a stream.
    let u = (seed ^ 0x5bd1e995) >>> 0;
    this.craft = () => { u = (u + 0x6D2B79F5) >>> 0; let t = u; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.t = 0.3;
    this.pieceNo = 0;
    this.piece = null;
    this.sec = null;
    this.rolls = 0;
    this.decisions = [];
    this.tonic = null;
    this.lastE = 0;
  }

  // ------- every musical decision goes through here and is logged --------
  pick(level, label, opts, t, quiet = false, extra = null) {
    const live = opts.filter((o) => o[1] > 0);
    const tot = live.reduce((a, o) => a + o[1], 0);
    let x = this.rng() * tot, idx = live.length - 1;
    for (let i = 0; i < live.length; i++) { x -= live[i][1]; if (x <= 0) { idx = i; break; } }
    this.rolls++;
    if (!quiet) this.decisions.push({ t, level, label, chosen: idx, options: live.map((o) => ({ name: o[2] ?? String(o[0]), p: o[1] / tot })), ...(extra ? extra(live[idx][0]) : {}) });
    return live[idx][0];
  }
  chance(level, label, p, t, yes = 'yes', no = 'no', quiet = false) { return this.pick(level, label, [[true, p, yes], [false, 1 - p, no]], t, quiet); }
  roll(opts) { return this.pick('', '', opts, 0, true); }
  // a choice made now but shown later (when the section it shapes begins)
  defer(level, label, opts) { const v = this.pick(level, label, opts, 0); return [v, this.decisions.pop()]; }

  // ------- piece ---------------------------------------------------------------
  newPiece() {
    if (this.pieceNo) this.t+=2.25;
    const t = this.t;
    const P = { no: ++this.pieceNo, sections: 0, elapsed: 0, peaked: false, t0: t, arrivals: 0, themeCount: 0 };
    if (this.tonic === null) this.tonic = this.pick('piece', 'Key', [2, 5, 7, 9, 0, 4, 10, 3].map((k) => [k, 1, spell(k, k)]), t);
    else {
      const iv = this.pick('piece', 'Modulation', [[3, 2.5, 'up a minor 3rd'], [8, 2, 'down a major 3rd'], [5, 2, 'up a 4th'], [7, 1.6, 'up a 5th'], [2, 1.2, 'up a step'], [1, 0.5, 'up a half step'], [0, 0.8, 'same key']], t);
      this.tonic = (this.tonic + iv) % 12;
    }
    P.tonic = this.tonic;
    P.mode = this.pick('piece', 'Mode', [['aeolian', 4.5, 'Aeolian (minor)'], ['dorian', 2, 'Dorian'], ['phrygian', 0.8, 'Phrygian'], ['ionian', 1.2, 'Ionian (major)'], ['mixolydian', 0.8, 'Mixolydian'], ['lydian', 0.9, 'Lydian']], t);
    P.homeMode = P.mode;
    // 6/8 is a compound meter: two dotted-quarter beats per bar, with its own (slower) beat
    P.meter = this.pick('piece', 'Meter', [[{ beats: 4, E: 8, name: '4/4' }, 7, '4/4'], [{ beats: 3, E: 6, name: '3/4' }, 1.4, '3/4'], [{ beats: 2, E: 6, name: '6/8' }, 1.6, '6/8']], t);
    P.bpm = this.pick('piece', 'Tempo', (P.meter.name === '6/8' ? [[50, 1], [54, 1.5], [58, 2], [62, 2], [66, 1.2], [70, 0.6]] : [[80, 1], [86, 1.5], [90, 2], [94, 2.5], [98, 2], [104, 1.2], [110, 0.6]])
      .map(([b, w]) => [b, w, b + (P.meter.name === '6/8' ? ' dotted-quarter beats per minute' : ' bpm')]), t);
    P.targetSecs = this.pick('piece', 'Length', [[180, 1, 'about 3 min'], [215, 2, 'about 3.5 min'], [250, 1.5, 'about 4 min'], [290, 0.8, 'up to 5 min']], t);
    P.palette = this.pick('piece', 'Palette', [['strings', 3, 'strings-led'], ['brass', 1.5, 'brass-led'], ['keys', 2, 'keys and mallets'], ['winds', 1.2, 'woodwind colours'], ['organ', 1.2, 'organ-led']]
      .map(([key,w,name])=>[key,key===this.lastPalette?w*.27:w,name]), t);
    this.lastPalette=P.palette;
    let anchor = 60 + ((this.tonic + 7) % 12); while (anchor < 66) anchor += 12; while (anchor > 77) anchor -= 12;
    P.anchor = anchor;          // the 5th of the key in the violin octave: where melodies ask their question
    P.motif = this.makeMotif(P, t);
    P.motif0 = { durs: P.motif.durs.slice(), steps: P.motif.steps.slice(), bars: P.motif.bars };
    P.theme = this.makeTheme(P, t);
    P.stmt = 0; P.lastMelEnd = null; P.melEndT = -1; P.builds = 0;
    P.prevChord = null;
    P.layers = { bass: [], pad: [], ost: [], mel: [] };
    P.energy = 0.15;
    this.piece = P;
    this.planForm(P, t);
    P.idea=writeTheme(P,usableDeg,this.craft);
    if(P.idea.id!=='exchange')singTheme(P.theme,{beats:P.meter.beats,scale:MODES[P.homeMode],rand:this.craft});
    this.planKeys(P);
    // The theme at the climax sets the ceiling for the whole piece. Only the
    // crest of the climax may pass it.
    P.ceiling=Math.max(...P.theme.notes.map(n=>scaleStep(P.anchor-7,n.deg,P.tonic,P.homeMode)))
      +this.themeRegister(P,P.chamber?72:76);
    P.highest=0;
    if(P.idea.id!=='ground'){
      // Report the finished theme after fitting the draft to its form.
      this.decisions=this.decisions.filter(d=>!d.label.startsWith('Theme:') &&
        !['Motif length','Motif contour','Motif rhythm'].includes(d.label));
      for(const [i,part] of ['question','answer'].entries()){
        const line=this.decisions.find(d=>d.label==='Theme harmony: '+part);
        line.options=[{name:P.theme.chords.slice(i*4,i*4+4).map(d=>mkChord(P.tonic,P.mode,d).num).join(' '),p:1}];
        line.chosen=0;
      }
    }
    this.announce('motif','Musical idea',P.idea.name,t);
    this.cast(P,t);
  }

  themeRegister(P,target,ceiling=86) {
    const pitches=P.theme.notes.map(n=>scaleStep(P.anchor-7,n.deg,P.tonic,this.sec?.piece===P.no?this.sec.mode:P.homeMode));
    const plain=P.theme.plain?.map(n=>scaleStep(P.anchor-7,n.deg,P.tonic,this.sec?.piece===P.no?this.sec.mode:P.homeMode))||pitches;
    const middle=plain.reduce((a,b)=>a+b,0)/plain.length;
    const good=[-12,0,12].filter(o=>Math.max(...pitches)+o<=ceiling && Math.min(...pitches)+o>=57);
    return good.sort((a,b)=>Math.abs(middle+a-target)-Math.abs(middle+b-target))[0]??0;
  }

  // Leave home between the theme and its return. Each episode settles in one
  // neighbouring key, and the last phrase before a return prepares the way
  // back. The mode stays, so the colour of the piece survives the journey.
  planKeys(P) {
    const pull=[[5,2.4],[-5,1.6],[-4,1.5],[3,1.5],[-2,1]];
    let region=0,heard=false,last=0;
    for(const slot of P.form){
      slot.region=0;
      const episode=['pulse','shadow','still','build'].includes(slot.role) && !slot.theme && !slot.ground;
      if(!episode){ if(slot.theme)heard=true; region=0; continue; }
      if(!heard)continue;
      if(!region){
        const options=pull.filter(([k])=>k!==last);
        let x=this.craft()*options.reduce((a,o)=>a+o[1],0);
        region=(options.find(o=>(x-=o[1])<=0)||options[0])[0];
        last=region;
      }
      slot.region=region;
    }
  }
  enterRegion(P,k) {
    const from=P.region||0;
    P.tonic=(P.tonic+k-from+12)%12; P.anchor+=k-from; P.region=k;
  }

  // ------- the arc: the whole piece is planned before it begins -------------------------
  planForm(P, t) {
    const arcKey = this.pick('section', 'Arc', Object.entries(ARCS).map(([k, a]) => {
      const paletteWeight=k==='dialogue'?({winds:2,keys:1.25,strings:1,organ:.5,brass:.23}[P.palette])
        : k==='ground' && P.palette==='organ'?1.8:1;
      return [k,a.w*paletteWeight*(k===this.lastArc?.18:1),a.name];
    }),t);
    this.lastArc=arcKey;
    P.chamber=arcKey==='dialogue';
    const arcDec = this.decisions[this.decisions.length - 1];
    const arc = ARCS[arcKey];
    const all = arc.slots.map((s) => { const [role, dec] = this.defer('section', 'Next section', s.r.map(([r, w]) => [r, w, cap(r)])); return { ...s, role, decs: [dec] }; });
    // fit which optional sections appear and how long each lasts, so the climax lands where the arc wants it
    // and the piece runs about its planned length
    const barSec = 60 / P.bpm * P.meter.beats;
    const lensOf = (s) => ROLES[s.role].len.filter(([b]) => (['full', 'tutti', 'reprise'].includes(s.theme) ? b >= 8 : s.theme === 'echo' ? b >= 4 : true));
    let best = null, bs = Infinity;
    for (let k = 0; k < 200; k++) {
      const inc = all.map((s) => s.opt === undefined || this.rng() < (s.opt + 0.5) / 2);
      const slots = all.filter((_, i) => inc[i]);
      const lens = slots.map((s) => { const o = lensOf(s); return o.length ? this.roll(o.map(([b, w]) => [b, w])) : 4; });
      const secs = lens.map((b, i) => b * barSec * (slots[i].role === 'coda' ? 1.3 : 1));
      const tot = secs.reduce((a, b) => a + b, 0);
      const mi = slots.findIndex((s) => s.main);
      const peakAt = secs.slice(0, mi).reduce((a, b) => a + b, 0) / tot;
      const score = 3 * Math.abs(peakAt - arc.peak) + Math.abs(tot - P.targetSecs) / P.targetSecs;
      if (score < bs) { bs = score; best = [slots, lens]; }
    }
    const [slots, lens] = best;
    slots.forEach((s, i) => { s.bars = lens[i]; s.decs = [s.decs[0], { t: 0, level: 'section', label: 'Section length', chosen: 0, options: [{ name: lens[i] + ' bars', p: 1 }] }]; });
    P.form = slots; P.secIdx = -1; P.arc = arcKey; P.arcName = arc.name;
    arcDec.form = slots.map((s) => cap(s.role));
  }

  makeMotif(P, t) {
    const E = P.meter.E;
    const bars = this.pick('motif', 'Motif length', [[1, 1, '1 bar'], [2, 2.2, '2 bars']], t);
    const total = E * bars;
    const feel = this.pick('motif', 'Motif rhythm', [['long', 3, 'long notes'], ['question', 2.5, 'question (long-short-long)'], ['dotted', 1.6, 'dotted'], ['flowing', 1.4, 'flowing']], t);
    const vocab = { long: [[8, 2], [6, 3], [4, 3], [2, 1.5]], question: [[3, 3], [2, 2], [4, 2], [6, 2]], dotted: [[3, 3], [1, 2.5], [4, 2], [6, 1]], flowing: [[2, 4], [1, 2], [4, 2], [3, 1]] }[feel];
    const durs = [];
    let left = total;
    while (left > 0) {
      const fit = vocab.filter(([d]) => d <= left);
      const d = fit.length ? this.roll(fit.map(([d, w]) => [d, w])) : left;
      durs.push(d); left -= d;
    }
    const min = total<=8?3:4;
    while(durs.length<min){
      const i=durs.indexOf(Math.max(...durs)),len=durs[i];
      const cut=P.meter.name==='6/8' && len>3 ? 3 : Math.ceil(len/2);
      durs.splice(i,1,cut,len-cut);
    }
    if (P.meter.name==='6/8' && durs.length>=3 && this.rng()<.72) {
      let pos=0;
      for(let i=0;i<durs.length-1;i++){
        const next=Math.round((pos+durs[i])/3)*3;
        if(next>pos && next<pos+durs[i]+durs[i+1] && Math.abs(next-pos-durs[i])===1){
          durs[i+1]+=pos+durs[i]-next;durs[i]=next-pos;
        }
        pos+=durs[i];
      }
    }
    const shape = this.pick('motif', 'Motif contour', [['question', 3, 'leap up, then steps'], ['arch', 2.2, 'arch'], ['rise', 1.6, 'rising'], ['sigh', 1.4, 'sighing fall'], ['valley', 1, 'valley']], t);
    const steps = [0];
    for (let i = 1; i < durs.length; i++) {
      const prev = steps[i - 1];
      let st;
      if (shape === 'question') st = i === 1 ? this.roll([[3, 2], [4, 1.5], [2, 1]]) : this.roll([[1, 2], [-1, 1.5], [0, 0.5]]);
      else if (shape === 'arch') st = i < durs.length / 2 ? this.roll([[1, 2], [2, 1.5]]) : this.roll([[-1, 2], [-2, 1]]);
      else if (shape === 'rise') st = this.roll([[1, 3], [2, 1.5], [-1, 0.5]]);
      else if (shape === 'sigh') st = i === 1 ? this.roll([[2, 1], [4, 1]]) : this.roll([[-1, 3], [-2, 0.8]]);
      else st = i < durs.length / 2 ? this.roll([[-1, 2], [-2, 1]]) : this.roll([[1, 2], [2, 1]]);
      steps.push(Math.max(-5, Math.min(8, prev + st)));
    }
    return { durs, steps, bars, feel, shape };
  }

  // ------- the theme: 8 bars built from the motif, a question (bars 1-4) and its answer (bars 5-8) -------------
  // Many candidate tunes are generated from the same motif and harmony; the one that best follows the craft
  // rules (a real range, one climax in the answer, leaps recovered by step, no static repeated notes) is kept.
  makeTheme(P, t) {
    const E = P.meter.E, m = P.motif, mode = P.homeMode, T = P.tonic;
    const okAll = (ds) => ds.every((d) => usableDeg(mode, d));
    const nm = (ds) => ds.map((d) => mkChord(T, mode, d).num).join(' ');
    const color = {dorian: [0,3,0,6], phrygian: [0,1,5,6], lydian: [0,1,5,4],mixolydian:[0,6,3,4],ionian:[0,5,1,4],aeolian:[0,5,3,6]}[mode];
    const answer = {dorian:[0,3,6,0], phrygian:[0,3,1,0],lydian:[0,1,4,0],mixolydian:[0,3,6,0],ionian:[0,1,4,0],aeolian:[0,5,6,0]}[mode];
    const anteO = [...THEME_ANTE,[color,4]].filter(([ds]) => okAll(ds)), consO = [...THEME_CONS,[answer,4]].filter(([ds]) => okAll(ds));
    const ante = this.pick('motif', 'Theme harmony: question', (anteO.length ? anteO : [[[0, 5, 3, 0], 1]]).map(([ds, w]) => [ds, w, nm(ds)]), t);
    const cons = this.pick('motif', 'Theme harmony: answer', (consO.length ? consO : [[[0, 3, 0, 0], 1]]).map(([ds, w]) => [ds, w, nm(ds)]), t);
    const chords = ante.concat(cons);
    const sc = MODES[mode];
    const semis = (d) => Math.floor(d / 7) * 12 + sc[((d % 7) + 7) % 7];
    const LIFTS = [[0, 3, 'like the question'], [1, 1.5, 'a step higher'], [2, 1, 'a third higher']];
    const gen = () => {
      const notes = [];
      const clampD = (d) => Math.max(-3, Math.min(10, d));
      const snapTo = (deg, pos) => nearestDegTone(deg, chords[Math.min(7, Math.floor(pos / E))]);
      const push = (pos, dur, deg, snap) => notes.push({ pos, dur, deg: clampD(snap ? snapTo(deg, pos) : deg), snap });
      const prefix = (durs, total) => { const out = []; let s = 0; for (const d of durs) { if (s >= total) break; const dd = Math.min(d, total - s); out.push(dd); s += dd; } if (s < total) out.push(total - s); return out; };
      // a stepwise path toward a target that never stands still
      const path = (from, to, n) => { const out = []; let cur = from; for (let i = 0; i < n; i++) { const left = n - i; const want = Math.round(cur + (to - cur) / left); cur = want === cur ? cur + (to >= from ? 1 : -1) : want; out.push(cur); } return out; };
      const seq = this.roll([[1, 2], [-1, 1.5], [2, 1]]);
      const unitA = (pos0, s0) => {
        let pos = pos0;
        const one = (base) => { for (let q = 0; q < m.durs.length; q++) { push(pos, m.durs[q], base + m.steps[q], pos % (E / 2) === 0 || m.durs[q] >= 4); pos += m.durs[q]; } };
        one(s0); if (m.bars === 1) one(s0 + seq);
        const unit = notes.filter((n) => n.pos >= pos0);
        if (unit.length >= 4 && new Set(unit.map((n) => n.dur)).size === 1 && this.rng() < 0.8) {       // close the unit on a longer note
          const a2 = unit[unit.length - 2], z = unit[unit.length - 1]; a2.dur += z.dur; notes.splice(notes.indexOf(z), 1);
        }
        return notes[notes.length - 1].deg;
      };
      const sA = nearestDegTone(this.roll([[4, 3], [2, 2], [0, 1.2], [7, 1]]), chords[0]);
      const endA = unitA(0, sA);
      const tgtB = nearestDegTone(sA + this.roll([[1, 2], [2, 1.5], [-1, 1], [3, 0.8]]), chords[3]);
      const r3 = prefix(m.durs, E);
      path(endA, tgtB + (tgtB >= endA ? -1 : 1), r3.length).forEach((d, i) => push(2 * E + r3.slice(0, i).reduce((x, y) => x + y, 0), r3[i], d, i === 0));
      push(3 * E, E, tgtB, true);
      const li = this.roll(LIFTS.map((x, i) => [i, x[1]]));
      const endA2 = unitA(4 * E, sA + LIFTS[li][0]);
      const Tc = Math.abs(endA2) <= Math.abs(endA2 - 7) ? 0 : 7;
      const pen = Tc + this.roll([[1, 2], [2, 1.5], [-1, 1]]);
      const r7 = prefix(m.durs, E);
      path(endA2, pen, r7.length).forEach((d, i) => push(6 * E + r7.slice(0, i).reduce((x, y) => x + y, 0), r7[i], d, i === 0));
      const lean = this.rng() < 0.35;
      if (lean) { push(7 * E, 2, Tc + 1, false); push(7 * E + 2, E - 2, Tc, false); } else push(7 * E, E, Tc, false);
      return { notes, li, lean };
    };
    const score = (notes) => {
      const ds = notes.map((n) => n.deg);
      let sc0 = 0;
      const hi = Math.max(...ds), lo = Math.min(...ds), range = hi - lo;
      if (range < 5) sc0 += (5 - range) * 3; if (range > 9) sc0 += (range - 9) * 2;
      const tops = notes.filter((n) => n.deg === hi);
      sc0 += 2 * (tops.length - 1);
      if (!(tops[0].pos >= 4 * E && tops[0].pos < 7 * E)) sc0 += 3;              // the climax belongs to the answer
      for (let i = 1; i < ds.length; i++) {
        const d = ds[i] - ds[i - 1], st = Math.abs(semis(ds[i]) - semis(ds[i - 1]));
        if (d === 0) sc0 += 2.5;
        if (i >= 2 && d === 0 && ds[i - 1] === ds[i - 2]) sc0 += 3;
        if (Math.abs(d) >= 5) sc0 += 2;
        if (st === 6 || st === 10 || st === 11) sc0 += 3;
        if (i >= 2) { const pd = ds[i - 1] - ds[i - 2]; if (Math.abs(pd) >= 3 && Math.sign(d) === Math.sign(pd) && d !== 0) sc0 += 1.5; }
      }
      const q4 = notes.filter((n) => n.pos >= 3 * E && n.pos < 4 * E);
      if (q4.length && ((q4[q4.length - 1].deg % 7) + 7) % 7 === 0) sc0 += 2;    // the question should not end at home
      return sc0;
    };
    let best = null, bs = Infinity;
    for (let k = 0; k < 40; k++) { const g = gen(); const v = score(g.notes); if (v < bs) { bs = v; best = g; } }
    // the choices behind the winning tune are shown with their odds
    this.decisions.push({ t, level: 'motif', label: 'Theme: the answer begins', chosen: best.li, options: LIFTS.map((x) => ({ name: x[2], p: x[1] / 5.5 })) });
    this.decisions.push({ t, level: 'motif', label: 'Theme: the last note', chosen: best.lean ? 0 : 1, options: [{ name: 'leans in from a step above', p: 0.35 }, { name: 'lands directly', p: 0.65 }] });
    return { chords, notes: best.notes, E, score: bs };
  }

  newSection() {
    if (!this.piece || this.piece.done) { this.newPiece(); }
    const P = this.piece, t = this.t;
    if (this.sec && this.sec.piece === P.no) {        // entry and exit bars were counted in the old section's bars
      const ob = this.sec.bars;
      for (const ls of Object.values(P.layers)) for (const l of ls) { l.from = Math.min(0, l.from - ob); if (l.until !== Infinity) l.until -= ob; }
    }
    this.enterRegion(P,0);
    P.secIdx++;
    const slot = P.form[P.secIdx];
    for (const d of slot.decs) { d.t = t; this.decisions.push(d); }
    const role = slot.role, bars = slot.bars;
    const previous=P.form[P.secIdx-1],following=P.form[P.secIdx+1];
    const R = ROLES[role];
    const jitter = (this.rng() - 0.5) * 0.08;
    let e0 = R.e[0] + jitter, e1 = R.e[1] + jitter;
    if (role === 'build') {
      e0=Math.max(.31,Math.min(.59,P.energy));
      if(previous?.role==='build')e0=.575;
      if(following?.role==='build')e1=.62;
    }
    if(P.chamber && role==='build'){e0=.31; e1=.56;}
    if (slot.es) { e0 *= slot.es; e1 *= slot.es; }
    // The smaller crest in a two-wave piece is a change of soloist.
    // Keep the massed entries, percussion and high register in reserve.
    const firstWave=role==='arrival' && !slot.main;
    if(firstWave){ e0=.55+jitter; e1=.71+jitter; }
    const S = { piece: P.no, role, bars, bar: 0, e0, e1, firstWave, t0: t, phraseIdx: 0, slot, theme: slot.theme || null };
    // hypermeter: the section is cut into phrases that pair up as question and answer; theme sections open with 4 + 4
    const planOf = (n) => { const ps = (PLANS[n] || [[[n], 1]]).map(([p, w]) => [p, LYRICAL.has(role) && p.some((x) => x !== p[0]) ? w * 0.35 : w, p.join(' + ') + ' bars']); return ps.length > 1 ? this.pick('section', 'Phrase plan', ps, t) : ps[0][0]; };
    S.themeAt = {};
    if (['full', 'tutti', 'reprise'].includes(S.theme)) {
      const rest = bars - 8;
      S.plan = [4, 4].concat(rest >= 2 ? planOf(rest) : []);
      S.themeAt = { 0: 'ante', 1: 'cons' };
      if (S.theme === 'tutti' && bars >= 16 && S.plan[2] === 4 && S.plan[3] === 4) S.themeAt = { 0: 'ante', 1: 'cons', 2: 'ante2', 3: 'cons2' };
      else if (S.theme === 'tutti' && S.plan[2] === 4) S.themeAt[2] = 'cons2';
    } else if (S.theme === 'echo') {
      S.plan = [4].concat(bars - 4 >= 2 ? planOf(bars - 4) : []);
      // Use the opening question when the full answer has only just
      // ended. Leave the last resolution for the final phrase.
      S.themeAt = { 0: this.sec?.themeAt?.[this.sec.plan.length-1]?.startsWith('cons') ? 'ante':'cons' };
    } else if(slot.ground) {
      S.plan=Array(bars/4).fill(4);
    } else S.plan = planOf(bars);
    S.grouping=P.cast.rhythm;
    if(!P.secIdx) this.announce('pattern','Accent pattern',S.grouping.join('+'),t);
    S.hr = this.pick('harmony','Harmonic rhythm',R.hr.map(([b,w])=>[b,w,b===1?'chord per bar':b+' bars per chord']),t,!!S.theme||!!slot.ground);
    if(S.theme||slot.ground) S.hr=1;
    if (role==='song' && S.theme==='full') S.exchange=P.chamber||this.chance('layer','Exchange',.62,t,'a second voice takes the answer','one player sings both halves');
    S.mode = P.mode;
    if (role === 'shadow' && MINORISH.has(P.homeMode)) S.mode = this.pick('harmony', 'Shadow colour', [['phrygian', 2, 'darken to Phrygian'], [P.homeMode, 2, 'stay ' + P.homeMode]], t);
    if (role === 'arrival' || role === 'afterglow' || (role === 'coda' && P.peaked)) {
      if (!P.arrivalMode) P.arrivalMode = !P.chamber && MINORISH.has(P.homeMode) ? this.pick('harmony', 'Arrival mode', [['ionian', 3, 'burst into major'], ['lydian', 0.8, 'lift to Lydian'], [P.homeMode, 2.2, 'stay dark']], t) : P.homeMode;
      S.mode = P.arrivalMode;
    }
    if (role === 'arrival' && slot.lift && this.chance('harmony', 'Key lift for the second wave', slot.lift, t, 'lift a step', 'stay')) { this.tonic = (this.tonic + 2) % 12; P.tonic = this.tonic; P.anchor += P.anchor + 2 > 77 ? -10 : 2; if (P.lastMelEnd) P.lastMelEnd += 2; }
    S.pedal = slot.ground ? false : ['emerge', 'shadow', 'still'].includes(role) ? this.chance('harmony', 'Pedal point', 0.4, t, 'hold the tonic', 'free bass')
      : role === 'build' ? this.chance('harmony', 'Pedal point', 0.2, t, 'tonic pedal under the build', 'free bass') : false;
    if (role==='breath') {S.e0=.31;S.e1=.55;}
    if (role==='afterglow') {S.e0=P.chamber?.43:.57;S.e1=.29;}
    if (role==='still' && previous?.role==='arrival')S.e0=.32;
    S.bpm = role === 'coda' ? Math.round(P.bpm * 0.82) : P.bpm;
    if (role === 'coda' && this.cutPending) { this.t += 60 / P.bpm * P.meter.beats; S.t0 = this.t; S.afterCut = true; }
    this.cutPending = false;
    // the tempo breathes: a per-bar rubato walk for lyrical roles, and an agogic lengthening of each phrase's last beat
    S.breath = BREATH[role] || 1;
    S.rub = []; let r = 1;
    for (let b = 0; b < bars; b++) { S.rub.push(RUBATO.has(role) ? r : 1); r = Math.max(0.985, Math.min(1.015, r + (this.rng() - 0.5) * 0.02)); }
    if (['song', 'build', 'arrival', 'afterglow', 'coda', 'still'].includes(role))
      S.pickup = this.pick('motif', 'Melody pickup', [[0, 3, 'the tune starts on the downbeat'], [1, 1.5, 'an eighth-note pickup'], [2, 2, 'a quarter-note pickup']], t);
    if (!P.chamber && !firstWave && (role === 'arrival' || (role === 'build' && e1 > 0.7)))
      S.brass = this.pick('pattern', 'Brass accents', [['strong', role === 'arrival' ? 2.5 : 1.2, 'short chords on the strong bars'], ['rhythm', role === 'build' ? 2 : 1.2, 'rhythmic brass on the accents'], ['none', 1.5, 'sustained brass only']], t);
    if (role === 'arrival' && S.plan.length >= 4)
      S.pullBack = this.chance('section', 'Shape of the climax', 0.6, t, 'pulls back before its last statement', 'pushes straight through');
    if (role === 'song' && S.theme === 'full' && P.sections > 0 && P.arc!=='ground')
      S.bassWait = this.chance('layer', 'Basses wait for the answer', 0.4, t, 'yes, the tune starts without them', 'no');
    if (!P.chamber && !firstWave && (role === 'arrival' || (role === 'build' && e1 > 0.7)))
      S.drums = this.chance('pattern', 'Ensemble drums', role === 'arrival' ? 0.6 : 0.35, t, 'low drums drive the beat', 'timpani only');
    S.motifOps = 0;
    if (role !== 'emerge' && role !== 'breath' && P.sections > 1 && this.chance('motif', 'Motif mutation', 0.3, t, 'mutate the motif', 'keep it')) this.mutateMotif(P, t);
    if (role === 'arrival') { P.peaked = true; P.builds = 0; P.arrivals++; }
    if (role === 'build') P.builds = (P.builds || 0) + 1;
    P.sections++;
    this.sec = S;
  }

  mutateMotif(P, t) {
    const m = P.motif;
    const op = this.pick('motif', 'Mutation', [['interval', 3, 'change an interval'], ['rhythm', 2, 'swap two durations'], ['extend', 1, 'extend the tail'], ['leap', 1.4, 'widen the opening leap']], t);
    const i = 1 + Math.floor(this.rng() * Math.max(1, m.steps.length - 1));
    if (op === 'interval' && m.steps.length > 1) m.steps[i] = Math.max(-5, Math.min(8, m.steps[i] + (this.rng() < 0.5 ? -1 : 1)));
    else if (op === 'rhythm' && m.durs.length > 2) {
      const j=m.durs.findIndex((v,k)=>k!==i && v!==m.durs[i]);
      if(j>=0)[m.durs[i],m.durs[j]]=[m.durs[j],m.durs[i]];
      else if(m.durs[i]>=2){m.durs[i]--;m.durs[i-1]++;}
    }
    else if (op === 'extend') {
      const last=m.durs.findLastIndex(d=>d>=2);
      if(last>=0){
        m.durs[last]--;
        m.durs.splice(last+1,0,1);
        m.steps.splice(last+1,0,m.steps[last]-1);
      }
    }
    else if (op === 'leap' && m.steps.length > 1) { for (let k = 1; k < m.steps.length; k++) m.steps[k] = Math.min(8, m.steps[k] + 1); }
  }

  // ------- colour: borrowed and chromatic chords ------------------------------------------------
  // returns a replacement chord or null. Borrowed chords carry the scale they come from, so melodies follow them;
  // chromatic chords are 'strict': every melody note over them is a chord tone.
  colorChord(P, S, d, t, preCadence) {
    const T = P.tonic, mode = S.mode, major = !MINORISH.has(mode);
    const pb = S.pedal ? T : null;
    const opts = [];
    if (major && d === 5) opts.push(['bVI', 3, 'borrowed from the minor key: bittersweet']);
    if (major && d === 3) opts.push(['iv', 2.5, 'a minor iv, borrowed: a sigh']);
    if (major && mode !== 'mixolydian' && (d === 4 || d === 6)) opts.push(['bVII', 2, 'a flat seven, borrowed: heroic']);
    if (major && d === 2 && ['arrival', 'build', 'song', 'afterglow'].includes(S.role)) opts.push(['III', 1.6, 'a major chord a third away: a sudden lift']);
    if (!major && d === 3 && mode !== 'dorian') opts.push(['IV', 2, 'a major IV, borrowed: warmth']);
    if (!major && d === 1 && mode !== 'phrygian' && ['shadow', 'build'].includes(S.role)) opts.push(['bII', 1.5, 'a flat two: dark and strange']);
    if (preCadence && d !== 4) opts.push(['V/V', 2.5, 'the dominant of the dominant: a stronger pull']);
    if (!opts.length) return null;
    const k = this.pick('harmony', 'Chord colour', opts.concat([[null, opts.reduce((a, o) => a + o[1], 0) * 0.8, 'keep it diatonic']]), t);
    if (!k) return null;
    let ch;
    if (k === 'bVI') ch = mkChord(T, 'aeolian', 5, 'plain', pb);
    else if (k === 'iv') ch = mkChord(T, 'aeolian', 3, 'plain', pb);
    else if (k === 'bVII') ch = mkChord(T, 'mixolydian', 6, 'plain', pb);
    else if (k === 'IV') ch = mkChord(T, 'dorian', 3, 'plain', pb);
    else if (k === 'bII') ch = mkChord(T, 'phrygian', 1, 'plain', pb);
    else if (k === 'III') { ch = mkChord(T, 'ionian', 2, 'plain', pb, true); ch.strict = true; ch.feel = 'a sudden lift'; }
    else if (k === 'V/V') {
      if (mode === 'lydian') ch = mkChord(T, 'lydian', 1, 'plain', pb);          // already diatonic in Lydian
      else { ch = mkChord(T, 'ionian', 1, 'plain', pb, true); ch.strict = true; }
      ch.num = 'V/V'; ch.feel = 'a stronger pull toward the dominant'; ch.deg = 1;
    }
    if (!ch.strict && k !== 'V/V') ch.feel = { bVI: 'borrowed, bittersweet', iv: 'borrowed, a sigh', bVII: 'borrowed, heroic', IV: 'borrowed, warm', bII: 'dark and strange' }[k] || ch.feel;
    ch.alt = k;
    return ch;
  }

  // walking bass: a chord takes its third in the bass when that turns a leap into a step
  invert(P, S, chords, cadence, t) {
    const p = INV_P[S.role] ?? 0.2;
    if (S.pedal || p <= 0) return chords;
    let walked = false;
    for (let i = 1; i < chords.length; i++) {
      const prev = chords[i - 1].bass, ch = chords[i];
      if (ch.bass !== ch.root || ch.strict) continue;
      if (i === chords.length - 1 && ['authentic', 'plagal', 'modal'].includes(cadence)) continue;
      if (i === chords.length - 2 && ['authentic', 'half', 'deceptive'].includes(cadence) && ch.deg === 4) continue;
      const third = ch.pcs[1];
      if (pcDist(ch.root, prev) <= 2 || pcDist(third, prev) > 2) continue;
      const nx = chords[i + 1];
      if (nx && pcDist(third, nx.bass) > 2 && pcDist(third, nx.root) > 2) continue;
      if (this.rng() < p) { chords[i] = withBass(ch, third); walked = true; }
    }
    if (walked) this.decisions.push({ t, level: 'harmony', label: 'Bass line', chosen: 0, options: [{ name: 'walks by step through an inversion', p: 1 }] });
    return chords;
  }

  // ------- harmony for one phrase ---------------------------------------------------
  // kind: 'ante' (question, ends open), 'cons' (answer, resolves), 'final' (the section's own ending)
  phraseChords(P, S, bars, t, kind, barTime) {
    const nCh0 = Math.max(1, Math.round(bars / S.hr));
    const mode = S.mode, T = P.tonic;
    const ok = (d) => usableDeg(mode, d);
    const label = (d) => { const c = mkChord(T, mode, d); return c.name + ' (' + c.num + ')'; };
    const per = bars / nCh0;
    // Three bars at a two-bar harmonic rhythm means 2 + 1, not a
    // chord change halfway through a bar under the old bass figure.
    let lens = Array.from({length:nCh0},(_,i)=>Math.round((i+1)*per)-Math.round(i*per));
    const at = (i) => barTime(lens.slice(0, i).reduce((a, b) => a + b, 0));
    // 1. how the phrase ends is decided first; its chords are consequences, not separate choices
    let fixed = {};
    let cadence = 'open', borrow = false;
    const isLast = kind === 'final';
    const quiet = ['emerge', 'still'].includes(S.role);
    if (S.role === 'coda' && isLast) {
      fixed[nCh0-1]=0;
      if(nCh0>1) {
        const before=mode==='phrygian'?1:mode==='lydian'?1:ok(3)&&this.rng()<.58?3:4;
        fixed[nCh0-2]=before;
        cadence=before===4?'authentic':before===3?'plagal':'modal';
        borrow=before===4 && MINORISH.has(mode) && this.rng()<.57;
      }
    }
    else if (nCh0 >= 2 && !(quiet && isLast)) {
      let opts;
      if (quiet) opts = [['open', 3, 'left open'], ['half', 1, 'on the dominant (unresolved)'], ['plagal', 0.6, 'softly home (iv to i)']];
      else if (isLast && (S.role === 'build' || S.role === 'breath')) opts = [['half', 3, 'on the dominant (unresolved)'], ['aeolian', 2.5, 'climbing VI to VII'], ['open', 1, 'left open']];
      else if (kind === 'ante') opts = [['half', 3, 'on the dominant (unresolved)'], ['open', 2, 'left open'], ['aeolian', 1.5, 'climbing VI to VII'], ['deceptive', 0.6, 'a surprise turn (V to VI)']];
      else opts = [['authentic', 2, 'resolving home (V to i)'], ['plagal', 1.8, 'softly home (iv to i)'], ['deceptive', 1, 'a surprise turn (V to VI)'], ['half', isLast ? 1.2 : 0.6, 'on the dominant (unresolved)'], ['aeolian', 1.2, 'climbing VI to VII'], ['open', isLast ? 1.2 : 0.8, 'left open']];
      opts = opts.filter(([c]) => (c !== 'plagal' || ok(3)) && (c !== 'aeolian' || (ok(5) && ok(6))) && (c !== 'deceptive' || ok(5)));
      const first = { authentic: nCh0 - 2, plagal: nCh0 - 2, deceptive: nCh0 - 2, half: nCh0 - 1, aeolian: nCh0 - 2, open: nCh0 - 1 };
      cadence = this.pick('harmony', 'How the phrase ends', opts.map(([c, w, n]) => [c, w, n]), at(Math.max(0, nCh0 - 2)));
      if (cadence === 'authentic') { fixed[nCh0 - 2] = 4; fixed[nCh0 - 1] = 0; }
      else if (cadence === 'plagal') { fixed[nCh0 - 2] = 3; fixed[nCh0 - 1] = 0; }
      else if (cadence === 'deceptive') { fixed[nCh0 - 2] = 4; fixed[nCh0 - 1] = 5; }
      else if (cadence === 'half') fixed[nCh0 - 1] = 4;
      else if (cadence === 'aeolian') { fixed[nCh0 - 2] = 5; fixed[nCh0 - 1] = 6; }
      // borrowing a major V (its leading tone) is a deliberate, visible choice in minor-ish modes
      if (['authentic', 'half', 'deceptive'].includes(cadence) && (MINORISH.has(mode) || !ok(4)))
        borrow = !ok(4) || this.chance('harmony', 'Borrow a major dominant', 0.7, at(first[cadence]), 'yes, for a stronger pull home', 'no, keep the modal colour');
      if (!ok(4) && !borrow) { for (const k in fixed) if (fixed[k] === 4) fixed[k] = ok(6) ? 6 : 3; }
      // a quicker turn into the cadence: the pre-dominant takes only the last bar before home
      if (['authentic', 'plagal', 'deceptive'].includes(cadence) && per >= 2 && kind !== 'ante'
        && this.chance('harmony', 'Cadence pace', 0.35, at(nCh0 - 2), 'a quicker turn into the cadence', 'even pacing')) {
        lens = lens.slice(0, nCh0 - 2).concat([per - 1, 1, per]);
        const nf = {}; for (const k in fixed) nf[+k >= nCh0 - 2 ? +k + 1 : +k] = fixed[k]; fixed = nf;
      }
    }
    const nCh = lens.length;
    // 2. the free slots are drawn from the chord graph, staying inside the mode
    const degs = [];
    let cur = P.prevChord && P.prevChord.mode === mode ? P.prevChord.deg : 0;
    for (let i = 0; i < nCh; i++) {
      let d;
      if (fixed[i] !== undefined) d = fixed[i];
      else if (i === 0 && S.bar === 0) {
        d = ['arrival', 'emerge', 'pulse', 'coda'].includes(S.role) ? 0
          : this.pick('harmony', 'Opening chord', [[0, 4], [5, 1], [3, 0.7]].filter(([k]) => ok(k)).map(([k, w]) => [k, w, label(k)]), at(0), false, (k) => ({ feel: mkChord(T, mode, k).feel }));
      } else {
        const opts = Object.entries(graphFor(mode, cur)).filter(([k]) => ok(+k) && +k !== fixed[i + 1] && +k !== cur).map(([k, w]) => [+k, w, label(+k)]);
        d = this.pick('harmony', 'Next chord', opts.length ? opts : [[0, 1, label(0)]], at(i), false, (k) => ({ feel: mkChord(T, mode, k).feel }));
      }
      degs.push(d); cur = d;
    }
    let chords = degs.map((d, i) => {
      const color = this.roll([['plain', 5], ['add9', 2.2], ['seventh', 1.2], ['sus', d === 4 ? 1.5 : 0.4]]);
      const isBorrowedV = borrow && d === 4 && fixed[i] === 4;
      const final = S.role === 'coda' && isLast && i === nCh - 1;
      // Leave a ninth hanging in the more spacious pieces. Give a
      // rhythmic or sharply articulated theme a clean triad instead.
      const ending=P.cast.motion==='air' || P.motif.feel==='long' ? 'add9':'plain';
      let ch = mkChord(T, mode, d, final ? ending : isBorrowedV ? 'plain' : color, S.pedal ? T : null, isBorrowedV);
      if (isBorrowedV) ch.strict = true;
      if (S.pedal && (!ch.pcs.includes(T) && (ch.strict || ch.pcs.some(pc=>pcDist(pc,T)===1)))) ch=withBass(ch,ch.root);
      // free chords may take a borrowed or chromatic colour; the slot before a dominant may become V of V
      if (fixed[i] === undefined && !(i === 0 && S.bar === 0) && this.rng() < (COLOR_P[S.role] ?? 0.1)) {
        const pre = fixed[i + 1] === 4 && ['authentic', 'half', 'deceptive'].includes(cadence);
        const alt = this.colorChord(P, S, d, at(i), pre);
        if (alt) ch = alt;
      }
      // a minor piece may end on a major chord
      if (final && MINORISH.has(mode) && this.chance('harmony', 'Final chord', 0.35, at(i), 'a major chord, the light let in', 'minor to the end')) { ch = mkChord(T, 'ionian', 0, ending); ch.feel = 'the light let in'; }
      if (S.pedal && (ch.strict || ch.pcs.some(pc=>pcDist(pc,T)===1))) ch=withBass(ch,ch.root);
      ch.mode = mode;
      return ch;
    });
    chords = this.invert(P, S, chords, cadence, at(1));
    P.prevChord = chords[chords.length - 1];
    const spans = []; let pos = 0;
    for (let i = 0; i < nCh; i++) { const last = spans[spans.length - 1]; if (last && last[2].name === chords[i].name) last[1] += lens[i]; else spans.push([pos, pos + lens[i], chords[i]]); pos += lens[i]; }
    return { chords: spans.map((x) => x[2]), cadence, spans };
  }

  // the theme brings its own harmony, one chord per bar, translated into the current mode
  themeChords(P, S, half, t) {
    const T = P.tonic, mode = S.mode;
    const base=half.startsWith('ante')?0:4;
    const degs=P.theme.chords.slice(base,base+4).map(d=>fallbackDeg(mode,d));
    // Preserve the tune but give the return its own harmonic direction.
    // Reharmonize one middle bar under a shared accented melody note,
    // protecting the downbeat of the question and the cadence of the answer.
    if(!P.chamber && (half.endsWith('2') || S.theme==='reprise')) {
      const choices=[];
      for(const j of [1,2]){
        if(j===2 && !base && degs[3]!==4)continue;
        const start=(base+j)*P.meter.E;
        const heads=(P.theme.plain||P.theme.notes).filter(n=>n.pos<=start+1 && n.pos+n.dur>start+.1);
        for(let d=0;d<7;d++){
          if(!usableDeg(mode,d) || degs.slice(j-1,j+2).includes(d)) continue;
          const rel=(d-degs[j]+7)%7;
          if(rel!==2 && rel!==5)continue;
          if(!heads.every(n=>[0,2,4].includes(((n.deg-d)%7+7)%7)))continue;
          const next=degs[j+1];
          const score=(graphFor(mode,d)[next]||0)+(graphFor(mode,degs[j-1])[d]||0)
            + (d===3||d===1?1:0);
          choices.push({j,d,score});
        }
      }
      choices.sort((a,b)=>b.score-a.score);
      if(choices.length){
        const {j,d}=choices[0];
        degs[j]=d;
        this.announce('harmony','New harmony','the tune returns over '+mkChord(T,mode,d).name,t(j));
      }
    }
    const unresolved=P.chamber && S.theme==='full' && base===4;
    if(unresolved)degs[3]=degs[2];
    let chords = degs.map((d, i) => {
      const color = S.role === 'arrival' && i !== 3 ? this.roll([['plain', 3], ['add9', 2]]) : 'plain';
      const ch = mkChord(T, mode, d, color, S.pedal ? T : null); ch.mode = mode; return ch;
    });
    const cadence = unresolved?'open':half.startsWith('ante') ? (degs[3] === 4 ? 'half' : 'open') : degs[2] === 4 ? 'authentic' : degs[2] === 3 ? 'plagal' : 'modal';
    if(P.arc!=='ground'||base!==0) chords=this.invert(P,S,chords,cadence,t(1));
    if(!base && P.idea.id==='pendulum'){
      const bass=chords[0].bass;
      chords[1]=withBass(chords[1],bass);
      if(chords[2].pcs.includes(bass))chords[2]=withBass(chords[2],bass);
    }
    P.prevChord = chords[3];
    const spans = [];
    chords.forEach((c, i) => { const last = spans[spans.length - 1]; if (last && last[2].name === c.name) last[1] = i + 1; else spans.push([i, i + 1, c]); });
    return { chords: spans.map((x) => x[2]), cadence, spans };
  }

  // Choose a small company of players for the whole piece. They have jobs
  // to return to, even after a long rest or a change of mode.
  cast(P, t) {
    const casts = {
      strings: [['vc_theme',4],['vln_theme',3],['piano_mel',1.5],['oboe',1]],
      keys: [['piano_mel',5],['oboe',1.5],['vc_theme',2],['vln_theme',1]],
      winds: [['oboe',3],['clarinets',2.5],['flutes',2],['bassoons',1]],
      brass: [['horns',3],['vc_theme',2],['piano_mel',1],['vln_theme',1.5]],
      organ: [['vc_theme',3],['piano_mel',2],['vln_theme',2],['oboe',1.5]],
    };
    const choose = (lbl,opts) => this.pick('layer',lbl,opts.map(([tr,w])=>[tr,w,pretty(tr)]), t);
    const lead = choose('Theme voice', casts[P.palette]);
    const lower = ['vc_theme','horns','bassoons'].includes(lead);
    const reply = choose('Answering voice', (lower ? [['vln_theme',4],['oboe',2],['piano_mel',2],['flutes',1]]
      : [['vc_theme',4],['horns',1],['clarinets',1.5],['vln_theme',2]]).filter(([tr])=>tr!==lead));
    const pulse = choose('Repeating figure', [
      ['piano',P.palette==='keys'?6:4],['harp',2.5],['vln_pizz',P.palette==='strings'?2.5:1],
      ['marimba',P.palette==='keys'?2:.65],['clarinets',P.palette==='winds'?3:.6],
      ['vla_spic',1.6],['organ_arp',P.palette==='organ'?2.5:0]
    ].filter(([tr])=>tr!==lead && tr!==reply && !([lead,reply].includes('piano_mel') && tr==='piano')));
    const pairs = DOUBLINGS.filter(([pair])=>pair[0]!=='trumpets'||P.palette==='brass'||P.palette==='organ');
    const pair = this.roll(pairs.map(([v,w])=>[v,w*(v.includes(lead)?1.65:1)*(P.palette==='brass'&&v.includes('horns')?2.5:1)]));
    const motion = this.pick('pattern','Pulse character',[
      ['flow',3,'a flowing line'], ['air',P.palette==='winds'?3:1.5,'spaces between the accents'],
      ['drive',P.palette==='brass'?3:1.6,'a persistent string rhythm']
    ],t);
    const triplet = P.meter.name !== '6/8' && P.meter.name !== '3/4' && motion==='flow'
      && ['piano','harp','marimba'].includes(pulse) && this.chance('pattern','Pulse division',.2,t,'three to a beat','two to a beat');
    const choir = P.palette==='organ' ? 'organ_soft' : this.roll([['vla_pad',4],['vln_pad',lower?3:1.5],['organ_soft',.6]]);
    const contrast = P.palette==='organ' ? 'organ' : P.palette==='brass' ? 'horns_chords'
      : this.roll([['vln_pad',3],['horns_chords',2.5],['vla_pad',2],['organ',.7]].filter(([tr])=>tr!==choir));
    const anchor = this.roll([['sustain',4],['octaves',lead==='piano_mel'?4:1.5],['pedal',P.palette==='organ'?5:.6]]);
    const drive = pulse==='vla_spic' ? 'vln_spic' : 'vla_spic';
    const accent = this.roll([['harp',2.4],['glock',.6],['vln_pizz',2],['marimba',1]].filter(([tr])=>tr!==pulse));
    const response = this.roll([['oboe',1.4],['clarinets',1.1],['flutes',2],['vc_theme',1.1],['horns',.7]]
      .filter(([tr])=> ![lead,reply,pulse,...pair].includes(tr)));
    // Plant the colours of the coda right in the first few bars. The
    // opening instrument can foreshadow a voice heard much later.
    const space = P.form[0].role;
    const quiet = choose('Opening melody', [[lead,4],[reply,2.25],[response,1.75]]
      .map(([tr,w])=>[tr,w*(tr===this.lastQuiet?.16:1)]));
    this.lastQuiet=quiet;
    const firstPulse=pulse==='piano' && quiet==='piano_mel' || pulse===quiet ? accent : pulse;
    const ground=P.arc==='ground';
    const opening = this.pick('layer','Opening texture',[
      ['solo',space==='pulse'?0:3,'one unaccompanied voice'],
      ['motion',space==='pulse'?5:space==='still'?1:2.6,'a pulse on '+pretty(firstPulse)],
      ['harmony',space==='pulse'?0:1.9,'an unfolding chord'],
      ['duet',ground?0:space==='still'?.5:1.45,'melody against a repeating figure']
    ],t);
    const rhythm = P.meter.name==='6/8' ? [3,3] : P.meter.name==='3/4' ? [2,2,2]
      : this.roll([[[3,3,2],3],[[2,3,3],1.2],[[3,2,3],1],[[4,4],1.5],[[2,2,2,2],1.3]]);
    P.cast = {lead,reply,pulse,pair,motion,triplet,choir,contrast,anchor,drive,accent,response,quiet,rhythm,opening,firstPulse};
    P.figures = new Map();
  }

  arrange(P, S, e, bars, sb, phI, tAt, isLast, soloReturn) {
    const L = P.layers, C = P.cast;
    const question = phI%2===0, late = (sb+bars/2)/S.bars >= .5;
    const first = sb===0, opening = P.secIdx===0 && first;
    const shape = S.role;
    const peak = S.slot.main;
    const beforePeak = P.form[P.secIdx+1]?.role==='arrival';
    const desired = {mel:[],bass:[],pad:[],ost:[]};
    const add = (r,tr,at=0,style='')=>{
      if (!tr || desired[r].some(x=>x.tr===tr)) return;
      desired[r].push({tr,at:Math.max(0,Math.min(bars-.25,at)),style});
    };
    const tune = (tr,at=0,style='all')=>add('mel',tr,at,style);
    const bass = (kind='sustain',at=0)=>add('bass',kind,at);
    const chord = (tr,at=0)=>add('pad',tr,at);
    const pulse = (tr=C.pulse,style='flow',at=0)=>add('ost',tr,at,style);
    const halfway = Math.floor(bars/2);
    const little = C.motion==='air';
    const held = C.choir;
    const low = ['vc_theme','bassoons','horns','clarinets'].includes(C.lead);
    const bright = low?'vln_pad':'vla_pad';
    const thrust = C.motion==='drive';
    const moment = S.themeAt[phI];
    const hasReply = C.reply!==C.lead;
    const sparse = ['emerge','still','coda','afterglow','breath'].includes(shape);
    // Openings introduce an identifiable motif. Slow burns save the whole
    // period for the arrival, even though its first few notes are familiar.
    if (S.slot.ground) {
      // A ground bass is fixed in pitch and rhythm for the whole piece.
      // Let the figures migrate, then bring in the bowed octave below it.
      const variation=P.secIdx>0;
      const developing=shape==='build';
      bass('pizz');
      if(developing && late)bass('sustain');
      pulse(opening?C.firstPulse:developing && late?C.drive:C.pulse,opening && little?'holes':'flow');
      if(variation && (!first || !developing))pulse(developing && late?C.pulse:C.accent,'echo');
      if(!opening)chord(developing && late?C.contrast:held,first?1:0);
      if(opening)tune(C.quiet,1,'fragment');
      else if(developing)tune(late?'horns':C.lead,0,late?'all':'fragment');
      else if(isLast || variation)tune(question?C.reply:C.response,0,'fragment');
    } else if (P.chamber && ['song','build','arrival','afterglow'].includes(shape)) {
      // In a dialogue the soloists change places on the return. They
      // rarely attack together, each new line growing out of a long note.
      const returning=shape==='arrival', growing=shape==='build';
      const lead=question!==returning?C.lead:C.reply;
      const partner=lead===C.reply?C.lead:C.reply;
      const join=!moment && (returning?(!first||!S.pullBack):growing?late&&!isLast:shape==='song'?!first:!isLast);
      tune(lead,0,growing && !late?'fragment':'all');
      if(join)tune(partner,0,'answer');
      if(first && (returning || shape==='song'))this.announce('layer','Dialogue',
        pretty(lead)+' and '+pretty(partner)+' trade the tune',tAt(0));
      if(shape==='song'){
        if(!first||!S.bassWait)bass(C.anchor);
        if(!first || little)chord(held);
        pulse(C.pulse,first?'holes':little?'echo':'flow');
      }else if(growing){
        bass(late?C.anchor:'pizz');
        pulse(C.pulse);
        if(late)chord(held);
        if(isLast)pulse(C.accent,'echo');
      }else if(returning){
        bass('sustain');
        chord(held);
        if(!question && !isLast)chord(held==='vln_pad'?'vla_pad':'vln_pad',halfway);
        pulse(C.pulse,first||isLast?'holes':'flow');
        if(!question)pulse(C.accent,'echo');
      }else{
        if(!isLast || first)chord(held);
        if(first)bass(C.anchor);
        pulse(C.pulse,'holes');
      }
    } else if(opening) {
      const delay=bars<3?.5:1;
      switch(C.opening) {
        case 'solo':
          tune(C.quiet);
          chord(held,delay);
          if(bars>2 && C.quiet==='piano_mel')bass(C.anchor,halfway);
          if(bars>3 && shape==='emerge')pulse(C.firstPulse,'holes',halfway);
          break;
        case 'motion':
          pulse(C.firstPulse,little || shape==='still'?'holes':'flow');
          tune(C.quiet,delay);
          if (shape==='pulse' || bars>=3) bass(shape==='pulse'?'pizz':C.anchor,delay);
          if(bars>=3)chord(held,halfway);
          break;
        case 'harmony':
          chord(held);
          tune(C.quiet,delay);
          if(held!=='organ_soft')bass(C.anchor,delay);
          if(bars>=3 && shape!=='still')pulse(C.firstPulse,'echo',halfway);
          break;
        case 'duet':
          tune(C.quiet);
          pulse(C.firstPulse,thrust?'flow':'holes');
          chord(held,Math.max(1,halfway));
          break;
      }
    } else switch(shape) {
      case 'emerge':
        tune(C.quiet);
        bass(C.anchor);
        chord(held);
        if (!first || P.meter.beats===2 && bars>=4) pulse(C.pulse,'holes',first?halfway:0);
        break;
      case 'still':
        tune(C.reply);
        chord(bright);
        bass(C.anchor);
        if (isLast && C.pulse==='harp') pulse('harp','echo',halfway);
        break;
      case 'pulse':
        pulse(C.pulse,little?'holes':'flow');
        bass(thrust?'pulse':little && !C.triplet?'pizz':C.anchor);
        chord(held,first?Math.min(1,halfway):0);
        if (!first && !isLast) pulse(C.accent,'echo');
        if (isLast && !first) tune(C.reply,0,'fragment');
        else if(!first && !question && S.bars>=10) tune(C.quiet===C.reply?C.lead:C.quiet,0,'fragment');
        break;
      case 'shadow':
        bass('sustain'); chord(P.palette==='organ'?'organ_soft':'vln_trem',first?halfway:0);
        pulse(thrust?'vla_spic':C.pulse,'holes');
        if (first || !question) tune(low?C.lead:'vc_theme',0,'fragment');
        if (!first) chord('vla_pad');
        break;
      case 'song':
        tune(S.theme==='reprise' ? C.quiet : moment==='cons' && S.exchange ? C.reply : !moment && late ? C.reply : C.lead);
        if (!(S.bassWait && phI===0)) bass(S.theme==='reprise'?C.anchor:'sustain');
        chord(held);
        if (!first && !question && !little) chord(C.contrast,halfway);
        if (S.theme!=='reprise' || !first) pulse(C.pulse,little || first && !thrust?'holes':'flow');
        if (phI>0 && hasReply && (question || !S.exchange && moment==='cons')) tune(C.response,0,'answer');
        break;
      case 'build':
        tune(e>.59 ? 'horns': C.reply,0,e<.55?'fragment':'all');
        bass('sustain');
        if (late && !C.triplet && thrust) bass('pulse',first?halfway:0);
        chord(held);
        if (late || P.builds>1) chord(!late?'vln_trem':C.contrast,first?halfway:0);
        pulse(thrust?C.drive:C.pulse);
        if (late) pulse(thrust?C.pulse:C.drive,'echo',first?halfway:0);
        if (late && !isLast && question) tune(C.response,0,'answer');
        if (isLast && !beforePeak && e>.6) chord('vln_trem',halfway);
        break;
      case 'breath':
        chord('vla_pad');
        bass(C.anchor);
        if (!isLast) pulse(C.pulse,'holes');
        if (first && bars>=3) tune(C.quiet,0,'fragment');
        break;
      case 'arrival': {
        if (S.firstWave) {
          const voice=question?C.response:C.lead;
          if(first)this.announce('layer','First return',pretty(voice)+' over plucked bass',tAt(0));
          tune(voice);
          if(!question)tune(C.response,0,'answer');
          bass(question?'pizz':C.anchor);
          pulse(C.pulse,question?'holes':'flow');
          chord(held,question?1:0);
          break;
        }
        if(soloReturn){
          // Recall a voice from the first statement at the centre
          // of the tutti. Leave a bar before the harmony comes back.
          const solo=C.pair.includes(C.lead)?C.reply:C.lead;
          this.announce('layer','Solo return','the melody returns to the '+pretty(solo),tAt(0));
          tune(solo);
          tune(C.response,1,'answer');
          bass(C.anchor);
          chord(held,1);
          pulse(C.pulse,'holes',halfway);
          break;
        }
        const rich = !first && (late || !question);
        const pair = C.pair;
        // Let the first player establish the question. Save the whole
        // pair for its answer, with a longer solo in the airy pieces.
        const join=first ? Math.min(bars-1,little || P.idea.id==='pendulum'?halfway:1) : 0;
        if (first) this.announce('layer','Theme doubling',pair.map(pretty).join(' and '),tAt(join));
        const secondQuestion=moment==='ante2';
        tune(secondQuestion?pair[1]:pair[0]);
        tune(secondQuestion?pair[0]:pair[1],join,secondQuestion?'ending':'all');
        if (peak && rich && isLast && !pair.includes('trumpets') && P.palette==='brass') tune('trumpets',0,'ending');
        bass('sustain');
        if (rich && !C.triplet && (thrust || P.palette==='strings')) bass('pulse');
        chord(held==='organ_soft'?'vla_pad':held);
        if (!first || thrust) chord(C.contrast,join);
        if (rich && !little) chord(P.palette==='brass' || pair.includes('horns')?'trombones':'horns_chords',halfway);
        pulse(thrust?C.drive:C.pulse,little?'holes':'flow');
        if (rich && peak) pulse(thrust?C.pulse:C.drive,'echo',first?halfway:0);
        if (secondQuestion || rich && question && !isLast && P.palette==='winds' ||
          moment==='cons2' && !pair.includes('trumpets') && P.palette!=='brass') tune(C.response,0,'answer');
        break;
      }
      case 'afterglow':
        tune(C.reply); bass('sustain'); chord(bright);
        if(!first && !isLast)tune(C.response,0,'answer');
        if (first) chord(held);
        if (P.palette==='strings' && isLast)chord('vln_high',halfway);
        pulse(C.pulse,'holes');
        break;
      case 'coda':
        tune(first && P.arc==='arch' && C.quiet===C.lead?C.reply:C.quiet);
        chord(held==='vln_pad'?'vla_pad':held);
        bass(C.anchor);
        if (!isLast && !S.afterCut) pulse(C.pulse,'holes');
        break;
    }
    if(moment && P.chamber){
      // Leave the delay between the knocks and the reply exposed.
      desired.ost=[];
      desired.pad=[];
      if(!desired.bass.length)bass('sustain');
      if(!question){
        chord(held,1);
        if(shape==='arrival')pulse(C.pulse,'holes',2);
      }
    }
    if(moment && P.idea.id==='suspension' && question){
      desired.ost=[];
      if(shape==='song'){
        desired.pad=desired.pad.slice(0,1);
        tune(C.response,0,'answer');
      }
    }
    if(moment && P.idea.id==='vault' && shape==='song' && question){
      desired.pad=[];
      desired.ost=[];
      chord(held,1);
    }
    // One player cannot sing the tune and play an independent figure.
    const singers = new Set(desired.mel.map(l=>l.tr));
    desired.ost = desired.ost.filter(({tr})=>!singers.has(tr)&&!(tr==='piano'&&singers.has('piano_mel')));
    if (singers.has('horns') && desired.pad.some(d=>d.tr==='horns_chords')) {
      desired.pad = desired.pad.filter(d=>d.tr!=='horns_chords');
      chord(peak?'trombones':'vln_pad');
    }
    const continuing = (r,name)=>L[r].find(x=>(x.kind || x.track)===name);
    for (const r of ['mel','bass','pad','ost']) {
      const next=[];
      for (const {tr,at,style} of desired[r]) {
        let l=continuing(r,tr);
        if (!l) {
          const time=tAt(at);
          const candidate=CAND[r].find(c=>c[0]===tr);
          if (!candidate) throw Error('Unknown part '+tr);
          this.announce('layer',ROLE_NAME[r]+': who joins',pretty(tr),time);
          l=this.makeLayer(P,S,r,candidate,time);
          l.from=sb+at;
        } else if (shape==='arrival' && at>0) l.from=sb+at;
        else l.from=Math.min(l.from,sb);
        l.age++;
        l.share=style; l.thin=style==='echo'; l.quiet=sparse;
        l.until=Infinity; l.dovetail=false;
        next.push(l);
      }
      const leaving=L[r].filter(x=>!next.includes(x));
      for(const l of leaving) this.announce('layer',l.desc+' bows out','the part rests',tAt(0));
      L[r]=next;
    }
  }
  announce(level,label,name,t) {
    this.decisions.push({t,level,label,chosen:0,options:[{name,p:1}]});
  }
  makeLayer(P,S,role,c,t) {
    const tr=c[0], C=P.cast;
    const base={role,track:tr,age:0,desc:pretty(tr),from:0,until:Infinity};
    if(role==='bass') return {...base,kind:tr,track:BASS_TRACK[tr],grouping:C.rhythm};
    if(role==='pad') return {...base,reg:c[4],prev:null};
    if(role==='mel') return {...base,oct:c[4],desc:pretty(tr)+' (melody)'};
    const E=P.meter.E;
    if (P.figures.has(tr)) return {...base,...P.figures.get(tr),phase:0};
    const sub=C.triplet?'t':tr===C.drive && P.meter.name==='4/4' && C.motion==='drive' && P.bpm<=94 &&
      this.chance('pattern','String division',.34,t,'sixteenth notes','eighth notes')?'s':'e';
    const slots=sub==='t'?P.meter.beats*3:sub==='s'?E*2:E;
    const contour=this.pick('pattern',pretty(tr)+': cell shape',
      Object.keys(OST_CONTOURS).map(k=>[k, ['updown','broken','rising3'].includes(k)?2:1,k]),t);
    const process=this.pick('pattern',pretty(tr)+': process',[
      ['group',4,'restarts with each accent'],['cycle',1.5,'cycles across the bar line'],['grow',.8,'grows a note at a time']],t);
    const grouping=sub==='t'?Array(P.meter.beats).fill(3):C.rhythm.map(n=>n*(sub==='s'?2:1));
    const cell=OST_CONTOURS[contour].slice();
    if(process==='cycle' && slots%cell.length===0) cell.push(cell[1]||0);
    const division={t:'triplets',s:'16ths',e:'8ths'}[sub];
    this.announce('pattern',pretty(tr)+': subdivision',division,t);
    const out={sub,slots,contour,cell,process,grouping,base:c[4],desc:pretty(tr)+' ('+contour+', '+division+', '+grouping.join('+')+')'};
    P.figures.set(tr,out);
    return {...base,...out,phase:0};
  }

  // ------- one phrase of music -----------------------------------------------------------
  next() {
    if (!this.sec || this.sec.bar >= this.sec.bars) {
      if (this.piece && this.piece.secIdx >= this.piece.form.length - 1) this.piece.done = true;
      this.newSection();
    }
    const P = this.piece, S = this.sec;
    const phI = S.phraseIdx;
    const bars = Math.max(1, Math.min(S.plan[phI] ?? 4, S.bars - S.bar));
    const isLast = S.bar + bars >= S.bars;
    const kind = isLast ? 'final' : phI % 2 === 0 ? 'ante' : 'cons';
    const themeHalf = bars === 4 ? S.themeAt[phI] : undefined;
    const soloReturn=!P.chamber && S.slot.main && S.pullBack && phI===2 && !isLast;
    const lightReturn=soloReturn || S.firstWave;
    const t0 = this.t, beats = P.meter.beats, E = P.meter.E;
    const beatDur = 60 / S.bpm, barDur = beatDur * beats;
    const sb = S.bar;                 // frozen: S.bar advances at the end of the phrase, timestamps must not move with it
    if (S.bar === 0) for (const d of this.decisions) d.t = Math.max(d.t, t0);
    const nextSlot = isLast ? P.form[P.secIdx + 1] : null;
    const nextRole = isLast ? (nextSlot ? nextSlot.role : 'new piece') : null;
    // The final phrase of a journey turns for home before the theme returns.
    const following = P.form[P.secIdx + 1];
    const region = isLast && phI && !following?.region ? 0 : S.slot.region||0;
    const wandered = P.lastRegion||0;
    this.enterRegion(P,region);
    if(region!==wandered)this.announce('harmony',region?'New key area':'Back home',
      (region?'the music moves to ':'the music returns to ')+spelling(P.tonic,P.tonic,S.mode)+' '+(MINORISH.has(S.mode)?'minor':'major'),t0);
    P.lastRegion=region;
    // ---- tempo map: section drift (builds press on, arrivals broaden, codas slow), rubato, and a breath at phrase ends ----
    // A running ostinato keeps strict time like a click track: rubato and phrase-end breaths shrink to a trace while
    // one plays. The breath is a ritardando spread over the last bar (two bars into an arrival), never a lurch on one beat.
    const nB = bars * beats;
    let st, T;
    const tempoMap = (pulsed) => {
      st = new Array(nB); T = [0];
      let X = S.breath - 1;                                                   // extra beats of time at the phrase end
      if (isLast) X = (1 + X) * (nextRole === 'arrival' ? 1.14 : nextRole === 'breath' ? 1 : 1.05) - 1;
      if (pulsed) X *= isLast ? (nextRole === 'arrival' ? 0.8 : 0.5) : 0.2;
      const W = Math.min(nB, isLast && nextRole === 'arrival' ? 2 * beats : Math.max(2, beats));
      const a = 2 * X / (W + 1);
      const rubAmt = pulsed ? 0.3 : 1;
      for (let i = 0; i < nB; i++) {
        const bar = sb + i / beats, prog = bar / S.bars;
        let s = 1;
        if (S.role === 'build') s /= 1 + 0.05 * prog;
        else if (S.role === 'arrival' && sb < 2) s *= 1 + 0.05 * Math.max(0, 1 - bar / 2);
        else if (S.role === 'coda') s *= 1 + 0.35 * Math.max(0, (bar - (S.bars - 3)) / 3);
        const k = Math.min(S.rub.length - 1, Math.floor(bar)), r0 = S.rub[k] || 1, r1 = S.rub[Math.min(S.rub.length - 1, k + 1)] || r0;
        s *= 1 + (r0 + (r1 - r0) * (bar - Math.floor(bar)) - 1) * rubAmt;
        const j = i - (nB - W);
        if (j >= 0) s *= 1 + a * (j + 1) / W;
        st[i] = s; T.push(T[i] + beatDur * s);
      }
    };
    tempoMap(P.layers.ost.length > 0 || P.layers.bass.some((l) => l.kind === 'pulse' || l.kind === 'pizz'));
    const timeOf = (barF) => {
      const x = barF * beats;
      // An upbeat belongs to the previous phrase's final beat, even
      // across a tempo change. A written pause breaks that connection.
      if (x < 0) return t0 + x * (P.lastEnd===t0 ? P.lastBeat : beatDur*st[0]);
      if (x >= nB) return t0 + T[nB] + (x - nB) * beatDur * st[nB - 1];
      const i = Math.floor(x); return t0 + T[i] + (x - i) * beatDur * st[i];
    };
    // ---- dynamics: the section's ramp, shaped by a hairpin across the phrase ----
    const quietNext = nextRole && ['still', 'afterglow', 'coda', 'new piece'].includes(nextRole);
    const ramp = (barF) => {
      let r = S.e0 + (S.e1 - S.e0) * Math.min(1, (sb + barF) / S.bars);
      // Draw out of the preceding build, and let the full orchestra
      // grow into the first answer instead of peaking on its first beat.
      if (nextRole==='arrival' && !nextSlot.main) r*=1-.25*Math.max(0,barF-bars+1);
      if (S.role==='arrival' && S.slot.main && !P.chamber && sb===0)
        r*=.84+.16*Math.min(1,barF/bars);
      if (S.pullBack && phI === 2) {
        const depth=soloReturn?.38:.2;
        r*=1-depth*(1-Math.min(1,Math.max(0,barF/bars)));
      }
      if (S.role === 'arrival' && isLast && quietNext) r *= 1 - 0.27 * Math.max(0, (barF / bars - 0.56) / .44);   // and eases off as it ends
      return r;
    };
    const A = HAIR[S.role] ?? 0.06;
    const hair = (barF) => { const f = Math.max(0, Math.min(1, barF / bars)); return f < 0.65 ? -0.5 + f / 0.65 : 0.5 - (f - 0.65) / 0.35 * 0.8; };
    const eAt = (barF) => Math.max(0.03, Math.min(1, ramp(barF) * (1 + A * hair(barF))));
    const e = ramp(0.5 * bars);
    P.energy = e;
    for (const l of P.layers.ost) l.thin = false;
    this.arrange(P, S, e, bars, sb, phI, timeOf, isLast, soloReturn);
    // re-time the phrase now the arranger has decided what plays through its end
    { const at = (l) => l.from - sb <= bars - 1 && l.until - sb >= bars - 0.01;
      tempoMap(P.layers.ost.some(at) || P.layers.bass.some((l) => (l.kind === 'pulse' || l.kind === 'pizz') && at(l)) || S.brass === 'rhythm'); }
    const onGround=S.slot.ground || P.arc==='ground' && themeHalf==='ante';
    const { cadence, spans: chordSpan } = themeHalf || S.slot.ground ?
      this.themeChords(P,S,themeHalf||'ante',timeOf) : this.phraseChords(P,S,bars,t0,kind,timeOf);
    // A return needs somewhere to return from. Close an open-ended approach
    // on the dominant. Keep the written chord for the choices that follow.
    if(!themeHalf && !onGround && nextRole==='arrival' && cadence==='open' && !S.pedal){
      const span=chordSpan.at(-1), home=span[2];
      if(chordSpan.length>1 && home.deg!==4 && chordSpan.at(-2)[2].deg!==4){
        const dominant=mkChord(P.tonic,S.mode,4,'plain',null,true);
        span[2]={...dominant,strict:true,mode:S.mode,written:home};
      }
    }
    if(S.slot.ground && phI===0) this.announce('harmony','Ground bass',
      (P.secIdx?'the bass line returns':'a four-bar bass line')+' · '+chordSpan.map(x=>spelling(x[2].bass,P.tonic,S.mode)).join(' – '),t0);
    const chordAt = (barF) => { for (const [a, b, ch] of chordSpan) if (barF >= a - 1e-9 && barF < b) return ch; return barF < 0 ? chordSpan[0][2] : chordSpan[chordSpan.length - 1][2]; };
    const resolving = ['authentic', 'plagal', 'modal'].includes(cadence);
    // melody notes follow borrowed chords' scales and land on chord tones of chromatic ones
    const fitPitch = (p, barF) => {
      const ch = chordAt(barF);
      if (ch.strict) return nearestChordTone(p, ch, 3);
      if (ch.scale && ch.scale !== S.mode) { const set = MODES[ch.scale].map((x) => (x + P.tonic) % 12); const pc = ((p % 12) + 12) % 12; if (!set.includes(pc)) return set.includes((pc + 11) % 12) ? p - 1 : p + 1; }
      return p;
    };
    const ev = [];
    const note = (track, b0, b1, pitch, lev, x = null) => {
      if (b1 <= b0) return;
      const ta = timeOf(b0), tb = timeOf(b1);
      ev.push({ type: 'note', track, t: ta, dur: Math.max(0.05, tb - ta), pitch, lev, b0, b1, ...(x || {}) });
    };
    const L = P.layers;
    const C=P.cast;
    const dynBase = { bass: .15, pad: .115, ost: .174, mel: .27 };
    const roleGain = { bass: .9, pad: .92, ost: .94, mel: 1.08 };      // the tune sits on top of the texture
    const lev = (role, barF) => Math.min(1, (dynBase[role] + 0.82 * Math.pow(eAt(barF), 1.15)) * roleGain[role]);
    const span = (l) => [Math.max(0, l.from - sb), Math.min(bars, l.until - sb)];     // where this voice sounds within the phrase
    const strong = (b) => (sb + b) % 4 === 0;                                           // hypermetric downbeat
    const approachP = { song: 0.4, build: 0.4, arrival: 0.35, afterglow: 0.35, pulse: 0.3, coda: 0.3 }[S.role] || 0.1;
    const busyTracks = new Set(Object.values(L).flat().map((l) => l.track));

    // ---- transitions are decided before the notes, so the melody can carry over and runs can avoid the silence ----
    let cut = false, gate = false, gesture = 'none';
    if (!P.chamber && isLast && S.role === 'arrival' && nextRole === 'coda') cut = this.chance('section', 'End of the arrival', 0.6, timeOf(bars), 'a hard cut to silence', 'let it ring on');
    if(nextRole==='arrival' && !nextSlot.main){
      this.announce('section','Into the first return','the ensemble recedes under the soloist',timeOf(bars-1));
    }else if(P.chamber && (nextRole==='arrival' || nextRole==='build')){
      gesture=this.pick('section',nextRole==='arrival'?'Into the arrival':'Into the build',
        [['gliss',1,'a short harp flourish'],['none',3,'a change of soloist']],timeOf(bars-1));
    }else if (isLast && nextRole === 'arrival') {
      gate = this.chance('section', 'Just before the arrival', S.role === 'breath' ? 0.8 : 0.4, timeOf(bars - 0.5), 'a moment of silence', 'drive straight in');
      gesture = this.pick('section', 'Into the arrival', [['run', 2, 'a rising string run'], ['gliss', 1.2, 'a harp glissando'], ['fill', 2, 'a drum fill'], ['none', 1, 'the swell alone']], timeOf(bars - 1));
    } else if (isLast && nextRole === 'build' && ['song', 'pulse', 'shadow', 'still', 'emerge', 'afterglow'].includes(S.role)) {
      gesture = this.pick('section', 'Into the build', [['fill', 1, 'a drum fill'], ['gliss', 1, 'a harp glissando'], ['none', 2.5, 'a plain change']], timeOf(bars - 1));
    }

    // One shared bass line for the whole ensemble, including the organ.
    // The register is planned ahead of the inversion and cadence.
    const path=bassPath(chordSpan,onGround?null:P.prevBass);
    // Decide where the bass walks from the line in the home key. The choice
    // then holds wherever the episode has travelled.
    const homePath=bassPath(chordSpan.map(([a,b,ch])=>[a,b,{bass:pcOf((ch.written||ch).bass-region)}]),onGround?null:P.homeBass);
    const bassAt=bf=>path[Math.max(0,chordSpan.findLastIndex(([a])=>a<=bf+1e-7))];
    const endHold=S.role==='coda' && isLast;
    const arrival=S.role==='arrival';
    const strongBeat = b => b===0 || strong(b) || (S.role==='build' && sb + b >= S.bars-2);
    const toRegister=(n,lo,hi)=>{while(n<lo)n+=12;while(n>hi)n-=12;return n;};
    if (L.bass.length) {P.prevBass=path.at(-1);P.homeBass=homePath.at(-1);}
    const activeBass=L.bass.length>0;
    const bowedBass=L.bass.some(l=>l.kind==='sustain');
    const rhythmicBass=L.bass.find(l=>l.kind==='pulse' || l.kind==='pizz');
    for (const l of L.bass) {
      const [s0,s1]=span(l);
      if (l.kind==='pulse' || l.kind==='pizz') {
        const starts=new Set(); let x=0;
        for (const step of S.grouping) {starts.add(x);x+=step;}
        for (let b=0;b<bars;b++) for (let i=0;i<E;i++) {
          const bf=b+i/E;
          if (bf<s0 || bf>=s1 || endHold && bf>=bars-1) continue;
          const hit=starts.has(i);
          if (!hit && (bowedBass || onGround || e<.55 || i===E-1 && b===bars-1 || i%2 && e<.85)) continue;
          if (bowedBass && !onGround && i===0 && !strongBeat(b))continue;
          const n=bassAt(bf);
          const p=onGround?n+12:toRegister(n,36,47);
          const dur=onGround ? (i===0 ? 1.55 : 1.08) : hit ? .78 : .54;
          const lv=lev('bass',bf)*(i===0?1.02:hit?.88:.65);
          note(l.track,bf,bf+dur/E,hit?p:p+12,lv,
            {release:onGround ? .19 : .105, ground:onGround});
          if (!bowedBass && hit && i===0 && e>.78 && strongBeat(b)) note('basses_spic',bf,bf+.83/E,n,lv*.91);
        }
        continue;
      }
      for (let i=0;i<chordSpan.length;i++) {
        const [a0,b0,ch]=chordSpan[i];
        const a=Math.max(a0,s0),b=Math.min(b0,s1);
        if (b<=a)continue;
        const bn=path[i], next=path[i+1];
        let end=b,walk=null;
        const reach=Math.abs(homePath[i+1]-homePath[i]);
        const walks=!onGround && !S.pedal && L.bass.length===1 && !endHold && !(ch.written||ch).strict && next!=null && b-a>=1 &&
            reach>=3 && reach<=5 && this.rng()<approachP;
        if (walks && !ch.strict && Math.abs(next-bn)>=3 && Math.abs(next-bn)<=5) {
          const step=scaleStep(next,next>bn?-1:1,P.tonic,ch.scale);
          if (step>=28 && step!==bn && Math.abs(next-step)<=2 && Math.abs(step-bn)<=3 && !ch.pcs.some(p=>pcDist(p,step)===1)) {
            walk=step;end=b-1/E;
          }
        }
        const speak=(tr,p,weight,lo,hi)=>{
          note(tr,a,end,p,lev('bass',a)*weight,{release:walk!==null?.1:.32,bassVoice:true});
          if (walk!==null)note(tr,end,b,toRegister(p+walk-bn,lo,hi),lev('bass',end)*weight*.78,{release:.12,bassVoice:true});
        };
        const depth=toRegister(bn,28,45);
        if (l.kind==='sustain') {
          speak('basses',depth,.94,28,48);
          const pulse=rhythmicBass && a>=span(rhythmicBass)[0];
          const brass=arrival && S.slot.main && eAt(a)>.86 && strongBeat(a) && (isLast || P.palette==='brass');
          if (brass) speak('tuba',toRegister(depth,33,46),.72,30,50);
          else if (!pulse && (depth<36 || e>.45 && L.pad.length<2) && !L.mel.some(m=>m.track==='vc_theme'))
            speak('vc_pad',depth+12,.83,36,62);
        } else if (l.kind==='pedal') {
          speak('organ_pedal',toRegister(bn,29,45),.82,28,48);
        } else {
          const p=toRegister(bn,36,47);
          const restrike=b-a>1.5 && !endHold && e>.23;
          note('piano_low',a,restrike?a+.97:end,p,lev('bass',a)*.9,{release:restrike?.12:.41,bassVoice:true});
          if (strongBeat(a) && e>.22)note('piano_low',a,Math.min(end,a+1.25),p-12,lev('bass',a)*.74,{release:.38});
          if(restrike)note('piano_low',a+1,end,p,lev('bass',a+1)*.72,{release:.38,bassVoice:true});
          if(walk!==null)note('piano_low',end,b,p+walk-bn,lev('bass',end)*.72,{release:.17,bassVoice:true});
        }
      }
    }
    // ---- melody: the theme when the plan calls for it, otherwise the motif, developed ----
    // The melody and its doublings share these small deviations. Keep
    // the written attack until we know who else is playing on that beat.
    const inflections=new Map();
    const onsetKey=t=>Math.round(t*10000);
    const melLayers = L.mel.filter((l) => { const [s0, s1] = span(l); return s1 > s0; });
    if (melLayers.length) {
      const line = [];
      const lead = melLayers[0], leadFrom = Math.max(0, lead.from - sb);
      const pk = themeHalf && P.idea.id!=='ground'?0:S.pickup||0;
      const addPickup = (k, startBar, first, ch) => {
        const prevNote = line.length ? line[line.length - 1] : null;
        let okPk = false;
        if (k === 0) okPk = lead.from <= sb && lead.age >= 2 && P.melEndT <= timeOf(-pk / E) - 0.02;
        else if (prevNote && (prevNote[1] - prevNote[0]) * E >= pk + 2) { prevNote[1] = startBar - pk / E; okPk = true; }
        if (okPk) {
          const kindPk = this.roll([['step', 3], ['leap', 1.5], ['same', 1]]);
          let pp = kindPk === 'step' ? scaleStep(first, -1, P.tonic, S.mode) : kindPk === 'leap' ? nearestChordTone(first - 5, ch, 2) : first;
          if (prevNote && Math.abs(pp - prevNote[2]) > 7) pp = scaleStep(first, prevNote[2] > first ? 1 : -1, P.tonic, S.mode);   // approach from the side the line is coming from
          line.push([startBar - pk / E, startBar, pp, k, true]);
        }
      };
      if (themeHalf) {
        // Translate the written theme or its variation into the current harmony.
        const half0 = themeHalf.startsWith('ante') ? 0 : 4 * E;
        // A second statement keeps the hook and its final note. Open
        // the inside of the phrase into a rising sequence or a turn.
        const reprise=themeHalf.endsWith('2');
        const turning=arrival && P.idea.id==='pendulum';
        const sung=arrival && half0 && P.idea.id==='song';
        let notes = turning ? pendulumReturn(P.theme,themeHalf,P.idea.cycle,S.slot.main)
          : sung ? singingAnswer(P.theme,reprise)
          : P.theme.notes.filter((n) => n.pos >= half0 && n.pos < half0 + 4 * E);
        if(turning && half0)this.announce('motif','Five-note answer',reprise?'invert the five notes in half time':'stretch the five notes into a singing line',timeOf(0));
        if(P.chamber && half0){
          if(S.theme==='full'){
            notes=notes.filter(n=>n.mark!=='resolve');
            this.announce('motif','Handoff','The second soloist enters a beat late and leaves the question open',timeOf(1/beats));
          }else this.announce('motif','Handoff','The held neighbour finally settles on the tonic',timeOf(3));
        }
        const real = (n) => { const barF = (n.pos - half0) / E; let p = scaleStep(P.anchor - 7, n.deg, P.tonic, S.mode); const ch = chordAt(barF); if (n.snap && !ch.pcs.includes(pcOf(p))) p = nearestChordTone(p, ch, 2); return fitPitch(p, barF); };
        if (pk > 0 && S.role !== 'arrival' && notes.length) addPickup(0, 0, real(notes[0]), chordAt(0));
        let pd = null;
        for (const n of notes) {
          const barF = (n.pos - half0) / E; let p = real(n);
          const prev = line.length ? line[line.length - 1] : null;
          if (!n.mark && prev && !prev[4] && p === prev[2] && pd !== null && n.deg !== pd) { const ch = chordAt(barF); for (let dd = 1; dd <= 4; dd++) { const c = p + Math.sign(n.deg - pd) * dd; if (ch.pcs.includes(pcOf(c))) { p = c; break; } } }
          line.push([barF, barF + n.dur / E, p, Math.floor(barF / 2), false,n.mark]); pd = n.deg;
        }
        if(reprise && !turning && !sung) {
          const response=themeHalf==='cons2';
          const index=line.findIndex(([a,b],i)=>!line[i][5] && i>0 && a>=.6 && a<3 && (b-a)*E>=3-.001);
          if(index>=0){
            const x=line[index];
            const end=x[1], start=end-2/E;
            const dir=response?1:Math.sign((line[index+1]?.[2]||x[2])-x[2])||-1;
            x[1]=start;
            const step=(n,at)=>fitPitch(scaleStep(x[2],dir*n,P.tonic,S.mode),at);
            line.splice(index+1,0,[start,end-1/E,step(1,start),x[3],false],
              [end-1/E,end,step(response?2:0,end-1/E),x[3],false]);
          }else{
            // Let a busy figure broaden for the last statement.
            const k=line.findIndex(([a,b],i)=>!line[i][5] && !line[i+1]?.[5] && i>0 && i<line.length-2 && a>1 && a<2.7 && (b-a)*E<=2);
            if (k>=0) {line[k][1]=line[k+1][1];line.splice(k+1,1);}
          }
        }
        const label = S.theme === 'echo' ? (themeHalf==='ante'?'The opening question returns quietly':'An echo of the theme’s closing phrase') : themeHalf.endsWith('2') ? 'The theme returns in a new orchestration' : themeHalf === 'cons' ? 'The theme\'s answer'
          : P.chamber && S.theme==='tutti'?'The soloists switch places for the return'
          : S.firstWave ? 'The theme passes to a soloist'
          : S.theme === 'tutti' ? (P.themeCount ? 'The main theme returns with the full orchestra' : 'The main theme, at last, with the full orchestra')
          : S.theme === 'reprise' ? 'The main theme returns, quietly' : P.themeCount ? 'The main theme returns' : 'The main theme is stated';
        this.decisions.push({ t: timeOf(0), level: 'motif', label: 'Theme', chosen: 0, options: [{ name: label, p: 1 }] });
        if (themeHalf === 'ante') P.themeCount++;
      } else {
        // Write a single phrase from the motif, with its own high point,
        // an answer and room to breathe. Even a one-bar cell must eventually
        // give way to a sustained destination.
        const developing=S.role==='build';
        const intimate=QUIET.has(S.role);
        const hint=lead.share==='fragment';
        const source=S.role==='coda'||S.role==='emerge'?P.motif0:P.motif;
        const total=bars*E;
        const window=hint?Math.min(total,(source.bars+.5)*E):total;
        const rest=Math.max(E/2,Math.floor(E*.68));
        const closing=endHold || isLast && !developing && !hint;
        const finalLen=closing ? E : intimate || kind==='cons' ? rest : Math.max(2,Math.floor(E*.42));
        const finish=Math.max(Math.min(window-1,leadFrom*E+2),window-finalLen);
        const startHeight=recentHeight(P.lastMelEnd,P.melEndT,t0,P.anchor);
        const ops=DEV_OPS[S.role] || DEV_OPS.song;
        let cursor=leadFrom*E, sentence=0, lastP=startHeight;
        const endChord=chordAt((window-.1)/E);
        const cadencePitch=nearestOf(endingTarget(P,S,kind,startHeight),endHold?[P.tonic]:endChord.pcs.slice(0,3),[endChord.root],9);
        const add=(a,b,p,k,mark)=>{
          if (b-a<.1)return;
          line.push([a/E,b/E,p,k,false,mark]);
          lastP=p;
        };
        const stepFrom=(p,d,pos)=>{
          const ch=chordAt(pos/E);
          return fitPitch(scaleStep(p,d,P.tonic,ch.scale||S.mode),pos/E);
        };
        while(cursor<finish){
          const remaining=finish-cursor;
          const first=sentence===0;
          // A closing turn walks toward the last note instead of starting
          // another exact copy of the motif on the last bar line.
          if(!first && remaining<=E){
            const count=remaining<=2?1:remaining<=5?2:3;
            for(let j=0;j<count;j++){
              const n=count-j, len=Math.ceil((finish-cursor)/n);
              let dir=Math.sign(cadencePitch-lastP);
              if(!dir)dir=kind==='ante'?1:-1;
              let x=stepFrom(lastP,dir*(n>1 && Math.abs(cadencePitch-lastP)>6?2:1),cursor);
              if(n===1 && (x===cadencePitch || Math.abs(x-cadencePitch)>4))
                x=stepFrom(cadencePitch,Math.sign(lastP-cadencePitch)||1,cursor);
              add(cursor,cursor+len,x,sentence);
              cursor+=len;
            }
            break;
          }
          const initial=first && (sb===0 || endHold);
          const options=Object.entries(ops).filter(([key])=>key!==P.lastOp && (!first || key!=='sequence'));
          const op=initial?'return':this.pick('motif','Development',options.map(([o,w])=>[o,w,o]),timeOf(cursor/E));
          P.lastOp=op;
          const m=op==='return'?P.motif0:source;
          const harmony=chordAt(cursor/E);
          const start=cursor;
          const rise=developing?Math.min(4,Math.floor((sb+cursor/E)*5/S.bars)):0;
          const phase=(sb+cursor/E)/S.bars;
          const wanted=P.anchor+(intimate?-4:0)+rise+Math.round(3*Math.sin(Math.PI*phase));
          const sequence=op==='sequence'? (kind==='ante'||developing?1:-1) : op==='climb'?2:0;
          const center=first?Math.round(.6*startHeight+.4*wanted):Math.round(.6*lastP+.4*wanted);
          let anchor=nearestChordTone(stepFrom(center,sequence,cursor),harmony,4);
          if(initial && !endHold && S.role==='emerge'){
            const degree=P.theme.notes[0].deg;
            anchor=nearestChordTone(scaleStep(P.anchor-7,degree,P.tonic,S.mode),harmony,4);
          }
          const signature=initial && !endHold && !harmony.strict && ['vault','exchange','pendulum','suspension'].includes(P.idea.id);
          const stretch=!signature && (intimate && first && m.bars===1 || op==='augment' || endHold);
          const fragment=op==='fragment' || hint || !first && remaining<=E*1.5;
          const steps=m.steps.map((v,i)=>op==='invert'?-v:op==='answer' && i>0?Math.round(v*.5)-1:v);
          const cap=fragment?Math.min(steps.length,Math.max(2,Math.ceil(steps.length*.63))):steps.length;
          const len=Math.min(remaining,(stretch?2:1)*m.bars*E);
          const n0=line.length;
          if(signature && P.idea.delay && len>P.idea.delay+2)cursor+=P.idea.delay;
          if (!signature && pk>0 && first && !leadFrom && !intimate && S.role!=='arrival') addPickup(0,0,anchor,harmony);
          for(let k=0;k<cap && cursor<start+len;k++){
            const d=Math.min(start+len-cursor,m.durs[k]*(stretch?2:1));
            let p=stepFrom(anchor,steps[k],cursor);
            if(first && k===0)p=anchor;
            if(op==='ornament' && d>=3 && k+1<cap){
              const turn=stepFrom(p,Math.sign(steps[k+1]-steps[k])||1,cursor+d-1);
              add(cursor,cursor+d-1,p,sentence);
              add(cursor+d-1,cursor+d,turn,sentence);
            } else {
              const knocks=signature && P.chamber && k<3;
              const protectedNote=signature && (knocks || P.idea.id==='vault' && k<2 ||
                P.idea.id==='pendulum' && k<4 || k===0);
              const mark=knocks?'short':protectedNote?'step':undefined;
              add(cursor,cursor+(knocks?Math.min(.76,d):d),p,sentence,mark);
            }
            cursor+=d;
          }
          // Allow the answering desk to speak between a fragment and the
          // next statement. Leave the last eighth unplayed, never as filler.
          if(cursor<start+len && line.length>n0){
            const release=fragment && start+len-cursor>=2 ? 1:0;
            if(!line.at(-1)[5])line.at(-1)[1]=(start+len-release)/E;
            cursor=start+len;
          }
          if (sentence && line.length>n0+1 && line[n0][1]-line[n0][0]>.3 && op==='answer') {
            line[n0][0]+=.5/E;
          }
          sentence++;
        }
        if (window>finish) add(finish,window,cadencePitch,sentence);
        if(hint && line.length)line.at(-1)[1]=Math.min(line.at(-1)[1],window/E-.2/E);
      }
      // Decide the register on the complete theme. Every statement in the
      // section then shares an octave, including question-to-answer handoffs.
      if (!line.length) throw Error('An empty melodic phrase');
      const recent=P.melEndT>t0-2;
      let shift=0;
      if (themeHalf) {
        if (S.themeShift===undefined) {
          S.themeShift=this.themeRegister(P,S.role==='arrival' ? (P.chamber || S.firstWave?72:76):69);
        }
        shift=S.themeShift;
      } else {
        const mid=line.reduce((sum,x)=>sum+x[2],0)/line.length;
        const aim=lead.oct<0?70:S.role==='coda'?68:S.role==='build'?72+4*(sb/S.bars):72;
        const crown=Math.max(...line.map(x=>x[2]));
        const fit=o=>Math.abs(mid+o-aim)+(S.slot.main?0:1.5*Math.max(0,crown+o+lead.oct-P.ceiling));
        shift=[0,-12,12,-24].sort((a,b)=>fit(a)-fit(b))[0];
      }
      for(const x of line)x[2]+=shift;
      // An inverted figure can finish an octave away from the written
      // cadence. Bring the two halves together before solving the line.
      joinOctaves(line,false);
      if (lead.share!=='fragment' && !themeHalf && line.at(-1)[1]<bars-.02) {
        // An odd-bar extension calls for a response, never an arbitrary
        // unchanging note across the next chord.
        const end=line.at(-1)[1], carry=nearestChordTone(line.at(-1)[2]-2,chordAt(end));
        line.push([end,bars,carry,line.at(-1)[3]+1,false]);
      }
      const lastInPiece=endHold;
      const alt=arrival && !lightReturn?75:70;
      const scale=ch=>MODES[ch.scale||S.mode].map(n=>pcOf(n+P.tonic));
      const solved=shapeLine(line,chordSpan,{E,beats,root:P.tonic,theme:!!themeHalf,
        previous:recent?P.lastMelEnd:null,altitude:alt,cadence:resolving,closing:lastInPiece,
        scale,ceiling:Math.max(P.ceiling-lead.oct+(S.slot.main?2:0),alt)});
      line.length=0;
      // A very short repeated pitch in a cantabile line is a tie, not
      // another sample attack. Preserve longer reiterations and accents.
      for(const x of solved) {
        const prev=line.at(-1);
        if(prev && !x[5] && !prev[5] && x[2]===prev[2] && !prev[4] && !x[4] && Math.abs(x[0]-prev[1])<.001 &&
          ((x[1]-prev[0])*E<3.1 || ((x[0]%1)>.01 && (x[1]-prev[0])*E<5.1))) {
          prev[1]=x[1];
        }else line.push(x);
      }
      if (!line.at(-1)[5] && !line.at(-2)?.[5] && lead.share!=='fragment' && (resolving || themeHalf?.startsWith('cons') || endHold))
        approachCadence(line,chordSpan,E,scale);
      if(!themeHalf && lead.share!=='fragment')
        ornamentLine(line,chordSpan,{E,beats,scale,rand:this.craft,limit:Math.min(86,Math.max(P.ceiling-lead.oct,alt))});
      // The climax keeps its best note for its last phrase.
      if(arrival && S.slot.main && (P.chamber?themeHalf==='ante2':isLast)){
        const voices=melLayers.filter(l=>l.share!=='answer');
        const oct=Math.max(...voices.map(l=>l.oct));
        const limit=Math.min(88,...voices.filter(l=>l.oct===oct).map(l=>RANGE[l.track][1]))-oct;
        const over=P.highest-oct, top=()=>Math.max(...line.map(n=>n[2]));
        const crest={E,beats,over,limit};
        // The last statement of the theme can soar an octave above itself.
        // Elsewhere raise a single note, and move the phrase if that fails.
        const soar=()=>{
          if(P.chamber || top()+12>limit || top()+12<=over)return false;
          for(const n of line)n[2]+=12;
          return true;
        };
        if(!(themeHalf && soar()) && top()<=over && !raiseCrest(line,chordSpan,crest) && !soar())
          raiseCrest(line,chordSpan,{...crest,reach:12});
        if(top()>over)this.announce('motif','High point','the melody reaches its highest note of the piece',timeOf(0));
      }
      joinOctaves(line,arrival && S.slot.main && isLast,53,88);
      // Phrase the melody with audible releases and short, idiomatic breaths.
      const last=line.at(-1);
      const release=lastInPiece ? .18 : arrival || S.role==='build' ? .08 : questionBreath(kind);
      const caesura=bars-release/beats;
      if (lead.share!=='fragment' && !last[5])
        last[1]=Math.min(themeHalf?last[1]:bars,Math.max(last[0]+.58/E,caesura));
      if (lastInPiece && last[0]>bars-.49 && line.length>1){
        const prev=line.at(-2);
        if(prev[0]<=bars-.85){prev[1]=bars-.6;last[0]=bars-.6;}
      }
      P.lastMelEnd=last[2]; P.melEndT=timeOf(last[1]);
      const melody=line.map(([a,b,pitch],i)=>({
        at:a*beats, length:(b-a)*beats, pitch,
        lean:!chordAt(a).pcs.includes(pcOf(pitch)) && Math.abs(pitch-line[i+1]?.[2])<=2,
      }));
      const contour=S.role==='build' && P.idea.id!=='ground'?'terrace':
        P.chamber && themeHalf?.startsWith('cons')?'sigh':P.idea.shape;
      const {focus,arc}=phraseShape(melody,contour);
      const pressing=S.role==='build' || S.role==='pulse';
      // All the desks borrow the same time. Hold the expressive note back
      // slightly and move through its approach, repaying the time by the
      // next bar. Structural downbeats and pick-ups stay put.
      const pulsed=arrival || L.ost.length || rhythmicBass;
      const freedom=pressing ? .004 : pulsed ? .008 : .018;
      line.forEach(([a],j)=>{
        if (a<=0 || !j || Math.abs(a-Math.round(a))<.001) return;
        const weight=j===focus || melody[j].lean ? 1 : j<focus && melody[j].length<1 ? -.55 : 0;
        if(weight)inflections.set(onsetKey(timeOf(a)),weight*freedom);
      });
      melLayers.forEach((l,li)=>{
        const [s0,s1]=span(l);
        const share=l.share||'all';
        const tr=l.track, oct=l.oct;
        const wind=['oboe','flutes','clarinets','horns','trumpets','bassoons'].includes(tr);
        const sh=fitShift(tr,line.map(n=>n[2]+oct));
        if(share==='answer'){
          const foreground=ev.filter(n=>n.primary);
          if (!foreground.length)return;
          const phrase=answerPhrase(foreground,chordSpan,RANGE[tr],{
            E,beats,from:s0,until:s1,brief:S.role==='build',previous:l.lastPitch
          });
          if(!phrase.length)return;
          const reply=phraseShape(phrase.map(({a,b,p})=>({at:a*beats,length:(b-a)*beats,pitch:p})));
          for(let k=0;k<phrase.length;k++){
            const {a,b,p}=phrase[k];
            const end=b-(wind?.06:.02)/beats;
            const closing=k===phrase.length-1;
            const level=lev('mel',a)*(wind?.81:.76)*(closing?.95:1);
            note(tr,a,end,p,level,{response:true,breath:closing,arc:reply.arc,release:closing?.35:.14});
            l.lastPitch=p;
          }
          return;
        }
        const duty=li===0?1:li===1?.78:.66;
        let previous=null;
        for(let j=0;j<line.length;j++){
          const [a,b,p,k,isPk,mark]=line[j];
          if (a<s0-(isPk?.5:0) || a>=s1) continue;
          if (share==='ending' && a<bars/2)continue;
          
          let pitch=fold(tr,p+oct+sh);
          if (previous!=null && Math.abs(pitch-previous)>=(mark?13:9)) {
            const adj=pitch+12*Math.sign(previous-pitch);
            if(adj>=RANGE[tr][0] && adj<=RANGE[tr][1])pitch=adj;
          }
          previous=pitch;
          const ending=j===line.length-1;
          const next=line[j+1];
          const short=(b-a)*E<=1.05;
          const pointed=mark==='short' || mark==='accent' && short || P.motif.feel==='dotted' && short && !isPk && !ending && !QUIET.has(S.role);
          const sigh=P.motif.shape==='sigh' && next && p>next[2] && p-next[2]<=2;
          const flowing=P.motif.feel==='flowing' || sigh;
          const space=ending?0:pointed?.135:flowing?.012:wind?.067:.024;
          const boundary=!ending && !isPk && k!==line[j+1][3];
          const breakBeforeAnswer=boundary && b-a>=2/E && !pressing &&
            (C.motion==='air' || S.theme==='reprise' || P.chamber && themeHalf);
          const rest=boundary && (wind || !arrival && kind==='ante' || breakBeforeAnswer);
          const breath=breakBeforeAnswer?(arrival?.28:.48):rest?.18:0;
          const end=Math.max(a+.48/E,b-(space+breath)/beats);
          const length=end-a;
          const resolved=melody[j-1]?.lean;
          const touch=isPk?.81:melody[j].lean?1.07:resolved?.92:pointed?.84:sigh?1.04:length*E<1.1?.91:1;
          const weight=mark==='accent'?1.27:mark==='short'?1.12:j===focus?1.065:ending&&!pressing?.96:1;
          // A fortissimo section still has weak syllables. Keep room
          // for the accent and lean away from the end of each slur.
          const force=lev('mel',Math.max(0,a));
          const stress=mark==='accent'||j===focus||melody[j].lean;
          const bow=stress?1:boundary || ending?.92:short?.94:.97;
          const lv=(force-.52*Math.max(0,force-.8))*weight*touch*duty*bow;
          note(tr,a,end,pitch,lv,{melody:true,primary:li===0,breath:rest||ending||pointed,arc,mark,
            slurTo:!ending && !rest && Math.abs(b-next[0])<.001 ? onsetKey(timeOf(next[0])) : null,
            release:pointed?.09:tr==='piano_mel'?(ending?1.5:rest?.32:chordAt(a)===chordAt(b)?.95:.52):ending?.5:rest?.17:.21});
        }
      });
    }
    P.highest=Math.max(P.highest,...ev.filter(n=>n.melody).map(n=>n.pitch));
    // Spread the harmony across the orchestra. One common tone is tied
    // across a change and a single prepared suspension may resolve late.
    const melNotes=ev.filter(n=>n.primary);
    const ranges={
      vla_pad:[48,68],vln_pad:[56,80],vln_trem:[58,79],vln_high:[72,87],
      horns_chords:[44,65],trombones:[40,57],organ_soft:[48,70],organ:[48,76],
    };
    const latest=new Map();
    for(const [a,b,ch] of chordSpan){
      const desks=L.pad.filter(l=>span(l)[0]<b && span(l)[1]>a).map(l=>{
        const [lo,hi]=ranges[l.track];
        return { l,lo,hi,prev:l.prev, count:1 };
      });
      if(!desks.length)continue;
      const notes=melNotes.filter(n=>n.b0<b-.01 && n.b1>a+.01);
      const pitches=notes.map(n=>n.pitch);
      const sounding=ev.filter(n=>n.type==='note' && (n.bassVoice || n.melody || n.response) &&
        Math.min(b,n.b1)-Math.max(a,n.b0)>=Math.min(.4,(b-a)*.6)).map(n=>n.pitch);
      // Keep the middle transparent under a solo. A held tune and a
      // bass already account for two voices of a four-part chord.
      const peak=arrival && S.slot.main && eAt(a)>.86 && kind!=='ante';
      const voices=activeBass && notes.length ? (peak?3:2) : 3;
      const want=Math.max(desks.length,voices);
      for (let k=desks.length;k<want;k++){
        const desk=desks.filter(d=>d.count<3 && (d.l.track!=='trombones'||d.count<2))
          .sort((x,y)=>x.count-y.count||y.hi-x.hi)[0];
        if(desk)desk.count++;
      }
      const parts=spreadChord(ch,desks,pitches,activeBass?bassAt(a):null,e,P.chordTop,sounding);
      P.chordTop=Math.max(...parts.flat());
      let canSuspend=!(ch.written||ch).strict && b-a>=1 && this.rng()<(SUS_P[S.role]??.12) && !ch.strict;
      for (let d=0;d<desks.length;d++){
        const {l,prev}=desks[d], tr=l.track;
        const [from,until]=span(l);
        const lo=Math.max(from,a),hi=Math.min(b,until);
        if (hi<=lo)continue;
        const levels=lev('pad',lo)*(desks.length>1?.9:1);
        const swell=hi-lo>=.95 && !tr.startsWith('organ');
        for(const [k,p] of parts[d].entries()){
          const key=tr+'-'+p;
          const recent=latest.get(key);
          if (recent && Math.abs(recent.b1-lo)<.001 && (hi-recent.b0)*barDur<10 && !strong(lo)) {
            recent.b1=hi;recent.dur=timeOf(hi)-recent.t;
            continue;
          }
          let start=lo;
          if (canSuspend && lo===a && prev && prev[k] && [1,2].includes(prev[k]-p)
            && !ch.pcs.includes(pcOf(prev[k])) && pcDist(ch.bass,prev[k])>=2
            && !pitches.some(x=>pcDist(x,prev[k])<=1)
            && !parts.flat().some(x=>x!==p && pcDist(x,prev[k])<2)) {
            const hold=latest.get(tr+'-'+prev[k]);
            if(hold && Math.abs(hold.b1-a)<.001){
              start=a+(C.triplet || beats===2 ? 2/3 : .75)/beats;
              hold.b1=start;hold.dur=timeOf(start)-hold.t;
              canSuspend=false;
            }
          }
          note(tr,start,hi,p,levels,{swell,release:hi>=bars && isLast?.57:.27,harmony:true});
          latest.set(key,ev.at(-1));
        }
        l.prev=parts[d];
      }
    }

    // A shared rhythmic grid. One hand carries the figure while the other
    // plays its pick-ups or lets the melody finish. Revoice without the
    // sudden octave flips caused by wrapping individual arpeggio notes.
    const motion=L.ost;
    // Carry the rhythm of the first idea into the accompaniment, even
    // in a passage without the tune. Each player keeps its own grid.
    const motifAttacks=[];
    let cursor=0;
    for(const length of P.motif0.durs){
      motifAttacks.push(cursor/E);
      cursor+=length;
    }
    const counters=ev.filter(n=>n.response);
    const lowHits=rhythmicBass?ev.filter(n=>n.track===rhythmicBass.track):[];
    const handoff=Math.max(1,Math.ceil(melNotes.at(-1)?.b1??0));
    const quote=!(P.chamber && themeHalf) && phI%2===0 && handoff<bars && !endHold && !gate &&
      (handoff<bars-1 || gesture==='none') && !ev.some(n=>n.response && n.b1>handoff) &&
      motion.find(l=>{
        const [a,b]=span(l);
        return ['piano','harp','marimba'].includes(l.track) && a<=handoff && b>=handoff+1;
      });
    // Reserve the reply first so a continuous figure cannot occupy
    // every one of the answering player's attacks.
    const players=motion.slice().sort((a,b)=>Number(b.share==='echo')-Number(a.share==='echo'));
    for (const l of players) {
      const [s0,s1]=span(l);
      const n=l.slots;
      const airy=l.share==='holes', answer=l.share==='echo';
      const bell=['glock','marimba'].includes(l.track);
      const winds=['clarinets','flutes'].includes(l.track);
      const [bottom,ceiling]=RANGE[l.track];
      for (let b=0;b<bars;b++) {
        const ch=chordAt(b);
        const high=bell && l.track==='glock';
        const center=l.base+5+(S.role==='build'?3*(sb+b)/S.bars:0)+(answer?4:0);
        const above=melNotes.filter(x=>x.b0<b+1 && x.b1>b);
        const melody=above.length?above.reduce((total,x)=>total+x.pitch,0)/above.length:null;
        const ideal=melody!=null && Math.abs(melody-center)<6 && !high && center-11>=bottom ?
          center-(melody>=62?8:-8) : center;
        const options=[];
        for (let p=bottom;p<=ceiling;p++) {
          if(!ch.pcs.slice(0,3).includes(pcOf(p)))continue;
          const tones=chordTones({...ch,pcs:ch.pcs.slice(0,3)},p,4);
          if (tones.at(-1)>ceiling)continue;
          let cost=Math.abs((p+tones.at(-1))*.5-ideal)*.4;
          if(l.previous!=null)cost+=Math.abs(l.previous-p)*.72;
          if(melody!==null && Math.abs(melody-tones[1])<3)cost+=1.4;
          if (p<50)cost+=1.5;
          options.push({tones,cost});
        }
        const tones=options.sort((a,b)=>a.cost-b.cost)[0]?.tones || chordTones(ch,bottom,4);
        l.previous=tones[0];
        if (l===quote && b===handoff) {
          const scale=MODES[ch.scale||S.mode].map(p=>pcOf(P.tonic+p));
          const echo=motifEcho(P.motif0,n,tones,ch.strict?[]:scale);
          if (echo.length) {
            this.announce('motif','Opening motif',pretty(l.track)+' recalls the first three notes',timeOf(b));
            const bed=ev.filter(v=>v.harmony && v.b0<b+1 && v.b1>b);
            const covered=echo.some(x=>bed.some(v=>Math.abs(v.pitch-x.pitch)<=1));
            const lift=covered && echo.every(x=>x.pitch+12<=Math.min(ceiling,81) &&
              bed.every(v=>Math.abs(v.pitch-x.pitch-12)>1)) ? 12:0;
            for (const [i,{at,pitch,length}] of echo.entries()) {
              const start=b+at/n;
              const level=lev('ost',start)+(bell?.12:0);
              note(l.track,start,start+.86*length/n,pitch+lift,level*[1.16,1.23,1.05][i],
                {figure:true,echo:true,release:bell?.26:.49});
            }
            l.phase=(l.phase+n)%l.cell.length;
            continue;
          }
        }
        let groups=l.grouping;
        if(l.process==='grow' && !answer) {
          const length=Math.min(5,2+(sb+b)%4);
          groups=[]; for(let left=n;left>0;left-=length)groups.push(Math.min(length,left));
        }
        const cellBar=(sb+b)%P.motif0.bars;
        const stresses=motifAttacks.filter(x=>Math.floor(x)===cellBar).map(x=>Math.round((x-cellBar)*n));
        let pos=0;
        for(let g=0;g<groups.length;g++)for(let j=0;j<groups[g];j++,pos++) {
          const bf=b+pos/n;
          if(bf<s0 || bf>=s1 || endHold && bf>=bars-1)continue;
          const accent=j===0;
          if(P.idea.id==='pendulum' && !answer && n===E && !onGround){
            const phase=((sb+b)*E+pos)%P.idea.cycle;
            if(phase!==0 && phase!==3 && !(arrival && pos===0))continue;
          }
          const cadenceGap=b===bars-1 && (quietNext || S.role==='breath' || !arrival && S.role!=='build');
          if (cadenceGap && pos/n>.55 && !answer) continue;
          if (answer && (j!==groups[g]-1 || (g===0 && b%2===0)))continue;
          if (airy && !accent && !(g===1 && j===1 && b%2===0))continue;
          if (bell && l.track==='glock' && (g!==groups.length-1 || (b+sb)%2===0 && bars>=3))continue;
          if (bell && !answer && !accent && (j%2===1||e<.36))continue;
          if(winds && (pos===n-1 && b%2 || j>0 && n>9))continue;
          if (!accent && b===bars-1 && pos===n-1 && S.role!=='build' && !answer)continue;
          const sounding=above.find(m=>m.b0<=bf && m.b1>bf);
          const stress=P.idea.id==='pendulum'?((sb+b)*E+pos*E/n)%P.idea.cycle===0:stresses.includes(pos);
          const singing=sounding && (bf-sounding.b0)*beats<.27;
          // In the light setting leave the foreground alone through
          // short notes. A running figure breathes on the soloist's
          // accents. In the driving setting it interlocks with the bass.
          if (!onGround && (pos || !strongBeat(b))) {
            if (singing && (answer || !accent || C.motion!=='drive'))continue;
            if (sounding && C.motion==='air' && !stress && (sounding.b1-sounding.b0)*beats<1.2)continue;
            if (C.motion==='drive' && lowHits.some(h=>Math.abs(h.b0-bf)<.001))continue;
            if (counters.some(m=>Math.abs(m.b0-bf)<.25/n || !accent && m.b0<bf && bf<m.b1))continue;
            if (motion.length>1 && !answer && ev.some(m=>m.figure && Math.abs(m.b0-bf)<.001))continue;
          }
          const p=figurePitch(l,tones,pos,g,j,sb+b,answer,sounding);
          const accentLevel=stress?1.09:accent?(g===0?.98:.9):.75;
          const firstSound=P.secIdx===0 && sb===0 && !sounding;
          // Let the soloist articulate the attack, then let the figure
          // surface again in the space under a long note.
          const overlap=sounding?(bf-sounding.b0)*beats:Infinity;
          const taper=firstSound?1.23:answer?.96:overlap<.31?.84:overlap<1?.95:1.08;
          const close=airy && g===1 && j===0 && b%2===0;
          const dur=(close?.87:airy||answer?1.38:winds?.71:.91)/n;
          note(l.track,bf,Math.min(bf+dur,b+1,s1),p,lev('ost',bf)*accentLevel*taper,
            {figure:true,release:winds?.09:bell?.26:l.track==='harp'?.69:l.track==='piano'?.57:.13});
        }
        l.phase=(l.phase+n)%l.cell.length;
      }
    }
    // The low drums reinforce structural beats. A timpani roll follows
    // the harmony actually sounding beneath it, including a key change.
    const timpPitch=bf=>toRegister(bassAt(bf),31,42);
    const bigBar = b=>strongBeat(b) && (arrival||eAt(b)>.55);
    const drum=(kind,bf,level)=>ev.push({type:'perc',kind,t:timeOf(bf),lev:level});
    if (!P.chamber && !lightReturn && e>.52 && !QUIET.has(S.role) && S.role!=='breath') {
      const pat=S.timp||(S.timp=this.pick('pattern','Timpani pattern',[
        ['downbeat',3,'the first beat of the phrase'],['pickup',1.7,'an upbeat to the next phrase'],
        ['rolls',1.1,'rolls into the next chord'],['tacet',.75,'silent for this section']
      ],t0));
      for(let b=0;b<bars;b++){
        const v=Math.min(.89,.18+eAt(b)*.78);
        const moving=S.role==='build'&&sb+b>=S.bars*.66;
        const push=arrival&&eAt(b)>.89&&(sb+b)%2===0;
        const lift=b===bars-1 && !quietNext && !gate;
        const strike=bigBar(b)||push||moving&&(sb+b)%2===0;
        if (pat==='rolls' && lift && nextRole!=='arrival')note('timp_roll',b+.5,b+1,timpPitch(b+.5),v*.9,{rise:.4});
        if (pat==='downbeat' || pat==='pickup') {
          if (strike)note('timpani',b,b+.42,timpPitch(b),v,{release:.62});
          if (pat==='pickup'&&lift)note('timpani',b+1-1/E,b+1,timpPitch(b+1-1/E),v*.69,{release:.34});
        }
        if (arrival && bigBar(b) && (!S.drums || sb+b===0)) drum(S.slot.main?'bd_f':'bd_p',b,.32+.21*eAt(b));
        if (S.drums && eAt(b)>.63 && (strike || C.motion==='drive' && eAt(b)>.87)){
          drum('drum_f',b,.24+.32*eAt(b));
          if (C.motion==='drive' && beats!==3 && eAt(b)>.82 && !quietNext) drum('drum_p',b+.5,.2+.21*eAt(b));
          if (moving && lift && gesture==='none') drum('drum_hi',b+1-1/E,.35);
        }
      }
    }
    // Brass punctuates holes in the line. Give the choir one spread chord.
    if(!lightReturn && S.brass && S.brass!=='none' && e>.61) {
      const hornsFree=!L.mel.some(l=>l.track==='horns')&&!L.pad.some(l=>l.track==='horns_chords');
      const trumpetsFree=!L.mel.some(l=>l.track==='trumpets');
      const trbsFree=!L.pad.some(l=>l.track==='trombones');
      for(let b=0;b<bars;b++) {
        const bar=sb+b;
        const points=bar%4===0 && (arrival || eAt(b)>.66) ? [0]:[];
        if(S.brass==='rhythm' && bar%4===1 && !(isLast&&b===bars-1))points.push(S.grouping[0]/E);
        for(const k of points) {
          const bf=b+k,ch=chordAt(bf);
          if(k>0 && melNotes.some(x=>Math.abs(bf-x.b0)<.001))continue;
          const tr=[trbsFree?'tbn_stac':null, hornsFree?'horns_stac':null,
            e>.82 && trumpetsFree && arrival && !k?'tpt_stac':null];
          const vv=voicing(ch,3,47,70,S.lastBrass);
          S.lastBrass=vv;
          for(let j=0;j<3;j++) {
            if(!tr[j] || tr[j]==='horns_stac' && !hornsFree)continue;
            const pitch=toRegister(vv[j],j===0?42:j===1?50:62,j===0?56:j===1?64:76);
            const g=lev('mel',bf)*(k===0?.67:.53);
            note(tr[j],bf,bf+.46/beats,pitch,g,{stab:true,release:.17});
          }
        }
      }
    }
    // Keep the fundamental under the orchestra, with no pitch scoop or new
    // attack on every bar. A common bass can sustain through a whole phrase.
    if (!P.chamber && !lightReturn && e>.49 && activeBass && (arrival || S.role==='build')) {
      for(let k=0;k<chordSpan.length;k++){
        const a=chordSpan[k][0];
        while(k+1<path.length && path[k]===path[k+1])k++;
        const b=chordSpan[k][1];
        ev.push({type:'sub',t:timeOf(a),dur:timeOf(b)-timeOf(a),midi:toRegister(bassAt(a),27,38),
          lev:.032+.2*Math.pow(Math.max(0,(eAt(a)-.45)/.55),1.45),att:.125,rel:.17});
      }
    }
    if (!P.chamber && arrival && S.slot.main) {
      // In the leaping theme the accent belongs on the landing of the
      // leap. In a suspended theme save the cymbal for the answer.
      const wait=P.idea.id==='suspension' || C.motion==='air';
      if(phI===(wait?1:0)){
        const accent=P.idea.id==='vault'?melNotes.find(n=>n.mark==='accent'):null;
        const hit=accent?.b0??0;
        if(!wait && C.motion==='drive')
          ev.push({type:'boom',t:timeOf(hit),lev:.32,root:toRegister(bassAt(hit),26,37)});
        drum('crash',hit,wait?.34:.49);
        if(P.palette==='organ') drum('gong',hit,.32);
      }
    }
    if (sb===0 && ['emerge','still'].includes(S.role) && P.palette==='keys') {
      ev.push({type:'shimmer',t:t0,dur:Math.max(3,timeOf(bars)-t0-.5),midi:P.anchor+12,lev:.002,att:2,rel:1.5});
    }

    // Transitions share the tempo map of the final phrase. Wind and string
    // runs follow the current chord, the roll lands on the incoming beat.
    // Count the breath in the same subdivisions as the fill leading
    // into it. Even a small offset here shifts the entire run.
    const gateAt=bars-.5/beats;
    const endAt=gate?gateAt:bars;
    if (!P.chamber && nextRole==='arrival' && nextSlot.main) {
      const rb=Math.min(bars,2);
      const lastStart=Math.max(bars-rb,chordSpan.at(-1)[0]);
      if (gesture!=='fill')note('timp_roll',lastStart,endAt,timpPitch(lastStart),.8,{rise:.18,release:.14});
      const tr=busyTracks.has('horns_chords') || busyTracks.has('horns')?'trombones':'horns_chords';
      if(!busyTracks.has(tr)){
        const v=voicing(chordAt(bars-.01),2,tr==='trombones'?44:50,tr==='trombones'?60:65,null);
        for(const p of v)note(tr,lastStart,endAt,p,.81,{rise:.3,release:.2});
      }
      if (P.palette==='organ')ev.push({type:'riser',t:timeOf(bars-rb),dur:timeOf(endAt)-timeOf(bars-rb),lev:.18});
      if(C.motion!=='air' && P.idea.id!=='suspension' && P.idea.id!=='vault')
        ev.push({type:'perc',kind:'cym_roll',t:timeOf(bars),lev:.46,lead:3.6});
      if (gate) ev.push({ type:'gate',t0:timeOf(gateAt),t1:timeOf(bars)-.004 });
    }
    const lastChord=chordAt(bars-.01);
    const top=midiOfPc(P.tonic,74,85);
    // Runs aim at the incoming tonic. The harp's notes keep ringing
    // over one another, so omit half-step neighbours of the chord.
    const run=(length,plucked)=>{
      const scale=lastChord.strict?MODES.mixolydian.map(x=>pcOf(lastChord.root+x))
        :MODES[lastChord.scale||S.mode].map(x=>pcOf(P.tonic+x));
      const pool=scale.filter(pc=>!plucked || lastChord.pcs.includes(pc) || lastChord.pcs.every(x=>pcDist(x,pc)>1));
      const notes=[];
      for(let p=top+(plucked?7:0)-1;notes.length<length;p--)if(pool.includes(pcOf(p)))notes.unshift(p);
      return notes;
    };
    if (gesture==='run'){
      const n=beats===4?8:6, step=1/(E*2);
      const onset=endAt-n*step,runNotes=run(n,false);
      for(let i=ev.length-1;i>=0;i--)if(ev[i].figure && ev[i].b0>=onset-.005 && /vln_spic|vla_spic/.test(ev[i].track))ev.splice(i,1);
      for(let i=0;i<n;i++){
        const bf=onset+i*step, p=runNotes[i];
        const lv=.32+.49*i/(n-1);
        note('vln_spic',bf,bf+step,p,lv,{release:.075});
        if(i>=n/2)note('vla_spic',bf,bf+step,p-12,lv*.78,{release:.08});
      }
    } else if(gesture==='gliss'){
      const n=P.chamber?7:12, runNotes=run(n,true);
      // Sweep in even subdivisions of the prevailing pulse. Leave
      // a quarter beat for the top string, a little more before a rest.
      const divisions=beats===2 || C.triplet ? 12 : 8;
      const step=1/(divisions*beats);
      const start=endAt-.25/beats-(n-1+(gate?1:0))*step;
      for(let i=ev.length-1;i>=0;i--) if(ev[i].figure && ev[i].track==='harp' && ev[i].b0>=start-.001)ev.splice(i,1);
      // Let the last strings sound across the barline. Damp passing
      // tones sooner and respect any written silence before the arrival.
      for(let i=0;i<n;i++){
        const bf=start+step*i, pitch=runNotes[i];
        const until=gate?Math.min(endAt,bf+.15):bf+.15;
        const decay=lastChord.pcs.includes(pcOf(pitch)) ? .65 : .34;
        const release=gate ? .19 : decay+.78*(i/(n-1))**2;
        note('harp',bf,until,pitch,(P.chamber?.21:.32)+.3*i/n,{release});
      }
    } else if(gesture==='fill'){
      const n=beats===4?6:4, step=1/(E*2);
      for(let i=0;i<n;i++)if(i!==1)drum(i%2?'drum_hi':i>n/2?'drum_f':'drum_p',endAt-(n-i)*step,.23+.36*i/(n-1));
    }
    if (cut) {
      ev.push({type:'gate',t0:timeOf(bars),t1:timeOf(bars)+barDur-.4});
      this.cutPending=true;
    }

    const melTr = new Set(L.mel.map((l) => l.track));
    const melEv = ev.filter((n) => n.type === 'note' && melTr.has(n.track));
    if (melEv.length) for (const n of ev) {
      if (n.type !== 'note' || !PAD_TRACKS.has(n.track)) continue;
      const over = melEv.filter((m) => m.t < n.t + n.dur && m.t + m.dur > n.t);
      if (!over.length) continue;
      if (over.some((m) => Math.abs(m.pitch - n.pitch) <= 2 && m.pitch !== n.pitch)) n.lev *= 0.78;
      else if (n.pitch > Math.max(...over.map((m) => m.pitch))) n.lev *= 0.86;
    }
    // ---- dynamics: turn levels into the engine's per-note curves, following the phrase's shape along each note ----
    const out = [];
    const ONESHOT = new Set(['piano', 'piano_low', 'piano_mel', 'vln_spic', 'vla_spic', 'vc_spic', 'basses_spic', 'harp', 'timpani', 'marimba', 'glock', 'vln_pizz', 'vc_pizz', 'tbn_stac', 'horns_stac', 'tpt_stac']);
    // Percussion, bass, chord and figure attacks pin a shared onset
    // to the beat. Resolve both ends of a slur against the same map.
    for(const n of ev)if(!n.melody && n.t!=null)inflections.delete(onsetKey(n.t));
    const byTrack = {};
    const seen=new Set();
    const sharedPatch={vc_theme:'vc',vc_pad:'vc',vln_theme:'vln',vln_pad:'vln',vln_high:'vln',
      piano:'pn',piano_low:'pn',piano_mel:'pn',horns:'hn',horns_chords:'hn',organ:'org',organ_arp:'org'};
    for (const n of ev.slice().sort((a,b)=>(b.melody?1:0)-(a.melody?1:0))) {
      if(n.type!=='note'){out.push(n);continue;}
      if(gate && n.b0>=gateAt-.0001)continue;
      const key=(sharedPatch[n.track]||n.track)+'-'+n.pitch+'-'+Math.round(n.t*100);
      if(seen.has(key))continue;
      seen.add(key);
      if (n.melody) {
        const delay=inflections.get(onsetKey(n.t))||0;
        n.t+=delay;
        n.dur+=(inflections.get(n.slurTo)||0)-delay;
        delete n.slurTo;
      }
      if(gate){
        const left=timeOf(gateAt)-n.t;
        if(left<.012)continue;
        if(n.dur>=left){
          n.dur=left;
          n.b1=gateAt;
          n.breath=true;
        }
      }
      (byTrack[n.track] ||= []).push(n);
    }
    for (const [track, list] of Object.entries(byTrack)) {
      list.sort((a, b) => a.t - b.t);
      const legato = ['vln_theme','vc_theme','horns','trumpets','oboe','bassoons','clarinets','flutes'].includes(track) && list.some(n=>n.melody||n.response);
      for (const n of list) {
        // Retain headroom through the loudest tutti. Sample the long
        // phrase continuously under the smaller bow or breath on each note.
        const pressure=bf=>n.arc ? .87+.24*n.arc(bf*beats) : 1;
        const d0 = Math.min(n.arc?.94:1, Math.max(0.03, n.lev));
        if (!ONESHOT.has(track) && !n.stab) {
          const k = Math.max(2, Math.ceil(n.dur / (n.arc?.17:.3)));
          const base = eAt(Math.max(0, n.b0));
          n.dyn = Array.from({ length: k + 1 }, (_, i) => {
            const x = i / k;
            const bf = n.b0 + (n.b1 - n.b0) * x;
            let v;
            if (n.rise !== undefined) v = n.lev * (n.rise + (1 - n.rise) * Math.pow(x, 1.5));
            else {
              v = d0 * eAt(Math.max(0, Math.min(bars, bf))) / base;
              if (n.swell) {
                // The inner parts can come forward as the soloist
                // sustains or breathes. Give each desk its own bow.
                const crest=track==='vla_pad'?.74:track.startsWith('vln')?1.28:1;
                v*=.87+.16*Math.sin(Math.PI*Math.pow(x,crest));
                const lead=melNotes.findLast(m=>m.b0<=bf && m.b1>bf);
                if(lead)v*=.88+.12*Math.min(1,(bf-lead.b0)*beats);
              }
              if (n.fade) v *= 1 - 0.8 * x;
              if (n.tail !== undefined && bf > n.tail) v *= Math.max(0.05, 1 - 0.95 * (bf - n.tail) / (n.b1 - n.tail));
              if (n.arc) {
                const amount=Math.min(1,n.dur/1.2);
                v*=pressure(bf);
                v*=1+amount*(.105*Math.sin(Math.PI*x)-.045);
                if (n.breath) v*=1-(S.role==='build'?.065:.16)*x*x;
              }
            }
            return [n.dur * x, Math.min(1, Math.max(0.03, v))];
          });
        } else n.dyn = Math.min(1,d0*pressure(n.b0));
        delete n.arc;
        if((gate || cut) && Array.isArray(n.dyn)){
          // Ease each desk out before the conductor's cutoff. The
          // timing remains part of the score, including for the stage.
          const stop=timeOf(gate?gateAt:bars);
          const lift=n.harmony?.48:n.bassVoice?.29:n.rise!=null?.14:.23;
          for(const point of n.dyn){
            const remain=stop-n.t-point[0];
            if(remain<lift)point[1]*=.12+.88*Math.sin(Math.max(0,remain/lift)*Math.PI/2);
          }
        }
        if(endHold && n.b1>bars-.32 && !n.stab){
          // Let the last chord release from the top down. Keep the low
          // strings and room sounding after the last soloist has stopped.
          n.release=Math.max(n.release||0,n.melody?1.26:n.bassVoice?1.9:1.6);
          if(Array.isArray(n.dyn))for(const point of n.dyn){
            const remaining=n.dur-point[0];
            const ease=Math.max(0,1-remaining/Math.min(1.8,n.dur));
            point[1]*=1-.44*ease*ease;
          }
        }
        if (legato) {
          n.legIn = list.some(m=>!m.breath && m.pitch!==n.pitch && m.t<n.t-.05 && Math.abs(m.t+m.dur-n.t)<.088);
          n.legOut = !n.breath && list.some(m=>m.pitch!==n.pitch && m.t>n.t+.05 && Math.abs(m.t-n.t-n.dur)<.088);
        }
        delete n.lev; delete n.b0; delete n.b1; delete n.swell; delete n.rise; delete n.stab; delete n.fade; delete n.tail;
        out.push(n);
      }
    }
    out.sort((a, b) => (a.t ?? a.t0) - (b.t ?? b.t0));
    const tEnd = timeOf(bars);
    P.lastEnd=tEnd;
    P.lastBeat=T[nB]-T[nB-1];
    this.lastE = e;
    S.bar = sb + bars;
    S.phraseIdx = phI + 1;
    P.elapsed += tEnd - t0;
    this.t = tEnd;
    const audible=new Set(out.filter(n=>n.type==='note').map(n=>n.track));
    const activeLayers=Object.values(L).flat().filter(l=>audible.has(l.track));
    const decisions=this.decisions.splice(0).filter(d=>{
      if(!d.label.endsWith('who joins'))return true;
      const name=d.options[d.chosen].name;
      const l=activeLayers.find(l=>pretty(l.kind||l.track)===name && d.label.startsWith(ROLE_NAME[l.role]));
      if(!l)return false;
      const first=out.find(n=>n.track===l.track);
      d.t=first.t;
      return true;
    });
    const info = {
      piece: P.no, section: S.role, key: spelling(P.tonic,P.tonic,S.mode), mode: S.mode, meter: P.meter.name, bpm: S.bpm, energy: e, t0, t1: tEnd,
      palette: P.palette, identity:P.idea.id, firstWave:S.firstWave, cadence, sectionBar: sb, sectionBars: S.bars, plan: S.plan, phrase: phI, phraseBars: bars, kind, theme: themeHalf || null,
      form: P.form.map((s) => s.role), lengths:P.form.map(s=>s.bars), secIdx: P.secIdx, arc: P.arcName, arcKey:P.arc, ground:!!S.slot.ground,
      chords: chordSpan.map(([a, , c]) => ({ t: timeOf(a), name: c.name, num: c.num, alt: c.alt || null })),
      layers: activeLayers.map(l=>{
        const ns=out.filter(n=>n.track===l.track);
        return {role:l.role,track:l.track,desc:l.desc,enter:ns[0].t,exit:Math.max(...ns.map(n=>n.t+n.dur))+.2};
      }),
      barTimes:Array.from({length:bars+1},(_,i)=>timeOf(i)),
      beats,beatTimes:T.map(x=>x+t0), intensity:T.map((x,k)=>eAt(k/beats)),
      themeNotes:P.theme.notes.map(n=>({pos:n.pos,dur:n.dur,deg:n.deg})), motifBars:P.motif.bars, eighths:E,
      rolls: this.rolls,
    };
    // A single bow carries the intimate phrases. Keep the section
    // sound for octave doublings and the large orchestral returns.
    if (P.chamber || lightReturn || ['still','emerge','coda'].includes(S.role) || S.role==='pulse' && e<.38) {
      const solo={vln_theme:'vln_solo',vc_theme:'vc_solo'};
      for (const n of out) if (n.track in solo) n.track=solo[n.track];
      for (const l of info.layers) if (l.track in solo){
        l.track=solo[l.track];
        l.desc=(l.track==='vc_solo'?'solo cello':'solo violin')+' (melody)';
      }
      // These labels refer to a melody. Other string players can
      // still supply harmony and rhythm in the same phrase.
      for (const d of decisions) {
        if (!['Melody: who joins','Opening melody','Dialogue','Solo return','First return'].includes(d.label)
          && !(P.chamber && ['Theme voice','Answering voice'].includes(d.label))) continue;
        for (const op of d.options)
          op.name=op.name.replace(/\bcellos\b/g,'solo cello').replace(/\bviolins\b/g,'solo violin');
      }
    }
    return { events: out, info, decisions };
  }
}
