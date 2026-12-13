// One choice per piece. The four weights correspond to the four rhythmic
// styles in synth-score. A softer pad leaves room for a brighter attack.
export const pads=[
  {id:'strings',name:'Wide strings',weights:[4,5,4,2],
    attack:.15,release:.65,hold:.79,peak:4800,body:2210,decay:.72,q:.16,trim:1,space:.30,width:.38},
  {id:'mist',name:'Breathy choir',weights:[5,2,2,3],
    attack:.35,release:.74,hold:.96,peak:4200,body:2620,decay:.85,q:.28,trim:.87,space:.54,width:.30},
  {id:'tape',name:'Tape organ',weights:[3,2,5,5],
    attack:.052,release:.46,hold:.73,peak:2740,body:1560,decay:.46,q:.46,trim:1.07,space:.23,width:.54},
  {id:'ice',name:'Shimmering FM',weights:[4,3,2,3],
    attack:.21,release:.69,hold:.86,peak:8450,body:4490,decay:.34,q:.6,trim:.86,space:.44,width:.25},
  {id:'tide',name:'Pulsing waves',weights:[1,5,4,4],
    attack:.082,release:.35,hold:.84,peak:3620,body:910,decay:.24,q:2.4,trim:1.03,space:.21,width:.43},
  {id:'brass',name:'Brass swell',weights:[2,4,6,2],
    attack:.062,release:.37,hold:.71,peak:4950,body:1410,decay:.46,q:1.5,trim:1.12,space:.31,width:.32},
  {id:'dust',name:'Stardust',weights:[5,3,2,3],
    attack:.46,release:.78,hold:.96,peak:10800,body:7450,decay:.84,q:.22,trim:.82,space:.64,width:.26},
  {id:'vowels',name:'Vowel sweep',weights:[2,3,3,4],
    attack:.121,release:.41,hold:.85,peak:7200,body:4230,decay:.54,q:.24,trim:.81,space:.39,width:.48},
  {id:'gate',name:'Trance gate',weights:[1,5,3,3],
    attack:.026,release:.19,hold:.92,peak:6500,body:2340,decay:.37,q:.72,trim:1.57,space:.24,width:.5,
    rhythm:[1,.28,.88,.8,.12,.9,.66,.08,.88,.15,.85,.67,.21,.7,.94,.15]},
  {id:'felt',name:'Felt piano',weights:[6,1,2,4],
    attack:.017,release:.71,hold:.29,peak:6700,body:1800,decay:1.32,q:.22,trim:1.17,space:.41,width:.18}
];
export const plucks=[
  {id:'glass',name:'Glass keys',weights:[5,3,1,2],pairs:['strings','tide'],
    attack:.003,release:.30,hold:.07,decay:.169,peak:6200,body:1200,q:.48,bend:15,trim:1,space:.53,echo:.57,width:.38},
  {id:'wire',name:'Picked strings',weights:[3,2,4,3],pairs:['mist','tape'],
    attack:.0015,release:.20,hold:.24,decay:.233,peak:10300,body:2110,q:.6,bend:6,trim:1.07,space:.29,echo:.32,width:.23},
  {id:'wood',name:'Hollow mallets',weights:[3,1,3,5],pairs:['ice','tide'],
    attack:.0012,release:.17,hold:.085,decay:.159,peak:5400,body:1120,q:.25,bend:29,trim:1.08,space:.33,echo:.45,width:.14},
  {id:'chime',name:'Silver bells',weights:[4,2,1,2],pairs:['tape','mist'],
    attack:.008,release:.44,hold:.23,decay:.276,peak:8950,body:2700,q:.4,bend:2,trim:.77,space:.66,echo:.31,width:.50},
  {id:'rubber',name:'Rubbery pulse',weights:[1,4,4,4],pairs:['strings','ice'],
    attack:.002,release:.13,hold:.125,decay:.156,peak:3720,body:740,q:4.5,bend:65,trim:1.09,space:.20,echo:.25,width:.16},
  {id:'flick',name:'Clipped saws',weights:[2,5,4,2],pairs:['mist','tape'],
    attack:.005,release:.14,hold:.22,decay:.19,peak:5500,body:1290,q:1.6,bend:-24,trim:.86,space:.32,echo:.44,width:.39},
  {id:'mouth',name:'Vocal cuts',weights:[3,4,2,4],pairs:['felt','strings','tide','tape'],
    attack:.014,release:.14,hold:.42,decay:.23,peak:11700,body:5660,q:.15,bend:-52,trim:.82,space:.43,echo:.43,width:.27},
  {id:'mute',name:'Palm mute',weights:[2,3,5,5],pairs:['dust','vowels','ice','mist'],
    attack:.0015,release:.115,hold:.046,decay:.128,peak:5200,body:720,q:.9,bend:28,trim:1.23,space:.16,echo:.20,width:.15},
  {id:'chip',name:'Arcade',weights:[2,4,4,2],pairs:['tape','mist','felt','strings'],
    attack:.002,release:.08,hold:.52,decay:.22,peak:6500,body:3020,q:.31,bend:0,trim:.61,space:.18,echo:.39,width:.15},
  {id:'backspin',name:'Reverse keys',weights:[5,3,2,3],pairs:['felt','brass','gate'],
    attack:.09,release:.074,hold:.88,decay:.21,peak:7950,body:1670,q:.58,bend:0,trim:.69,space:.52,echo:.47,width:.59},
  {id:'flute',name:'Air flute',weights:[5,1,2,4],pairs:['brass','gate','vowels','tide'],
    attack:.028,release:.20,hold:.68,decay:.29,peak:9200,body:3570,q:.28,bend:-145,trim:.69,space:.56,echo:.37,width:.29},
  {id:'acid',name:'Acid line',weights:[1,5,5,3],pairs:['mist','dust','tape','strings'],
    attack:.003,release:.12,hold:.34,decay:.20,peak:4750,body:660,q:12,bend:12,trim:.70,space:.12,echo:.34,width:.14}
];
export const profiles=Object.fromEntries([
  ...pads.map(p=>[p.id,{...p,track:'pad'}]),
  ...plucks.map(p=>[p.id,{...p,track:'pluck'}])
]);
