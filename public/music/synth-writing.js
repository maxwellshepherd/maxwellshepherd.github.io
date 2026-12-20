// Each approach has a way of keeping time, changing harmony and handing
// the tune to another player. The drum kit and patch draws stay independent.
// Chord numbers are relative to the parent major scale (6 is the minor tonic).
export const approaches=[
  {id:'clockwork',name:'Interlocking parts in groups of five',shape:'terrace',voices:[2,4,2,1],
    major:['1325','1542','1153','3415'],minor:['6362','6235','6432','3665'],
    rhythms:[[0,2,3,6,8],[0,1,4,6,8],[1,3,4,7,9],[0,2,5,7,8]],
    tunes:[[0,-2,0,2,1],[0,1,2,0,-2],[0,2,-1,0,-1],[0,0,2,-1,0]]},
  {id:'angular',name:'Wide jumps and abrupt stops',shape:'strike',voices:[1,2,3,2],
    major:['1532','3115','1436','5213'],minor:['6634','6365','3624','6253'],
    rhythms:[[0,1,4,7],[2,3,6,10],[0,3,5,6],[1,4,5,9],[0,2,3,8]],
    tunes:[[0,0,5,4],[0,-4,-2,0],[0,4,3,-1],[0,-1,4,3],[0,0,-5,-4]]},
  {id:'drift',name:'Slow changes beneath a suspended melody',shape:'swell',voices:[0,3,0,4],
    major:['1144','4433','1166','4411'],minor:['6644','6633','4466','6611'],
    rhythms:[[0,6,10,16],[2,7,11,16],[0,8,12,18],[4,8,10,16]],
    tunes:[[0,-1,-2,-2],[0,2,1,0],[0,-2,0,2],[0,1,0,4],[0,2,0,-1]]},
  {id:'intimate',name:'An offbeat solo with a quiet reply',shape:'sigh',voices:[4,0,3,4],
    major:['1364','1234','4152','6412'],minor:['6123','4136','6435','2615'],
    rhythms:[[3,5,6,10],[4,7,9,11],[2,6,7,9],[1,3,6,11],[4,6,8,12]],
    tunes:[[0,1,0,-2],[0,-1,-2,0],[0,2,4,3],[0,-2,-1,0],[0,-1,0,2]]},
  {id:'minimal',name:'A short call answered by the bass',shape:'strike',voices:[4,2,0,3],
    major:['1142','1115','4425','1163'],minor:['6643','6665','4463','6632'],
    rhythms:[[0,3,8,16],[0,2,6,16],[0,4,7,16],[0,3,6,16],[1,4,7,17]],
    tunes:[[0,0,2,1],[0,-1,0,2],[0,1,0,-2],[0,-2,0,0],[0,2,0,-1]]}
];

// The beat stays in four. The five attacks wrap over the barline, so
// different notes line up with the kick on subsequent passes.
export function rotatingAccents(at, attacks) {
  return Array.from({length:16},(_,i)=>i).filter(i=>attacks.includes((at+i)%10));
}

// Write the backing as a conversation. Each bar can have one moving part
// and one sustained part. Withdrawing one of them leaves a real rest.
export function orchestration(id,context) {
  const {b,head,tail,rise,loud,first,full,chopped,soft,texture,style,turning,outro,silent}=context;
  const even=b%2===0, answer=b>=2;
  const part=(moving,held,second=false)=>({
    keys:moving==='keys',short:moving==='short',pulses:moving==='pulses',
    bed:held==='pad',wide:held==='saws',second
  });
  if(silent || tail && b===3 || head && texture===0 && b===1)return part(null);
  if(tail && outro==='echo')return part(even?'keys':null);
  if(head || tail){
    if(id==='minimal')return part(even?'keys':null);
    if(id==='drift')return part(even?'keys':null,'pad');
    if(id==='angular')return part(even?'keys':'short');
    if(id==='intimate')return part(even?'keys':null,even?null:'pad');
    return part(even?'keys':'pulses');
  }
  if(id==='minimal'){
    if(soft)return part(null,answer?'pad':null);
    return part(even && (full || rise || !first)?'short':null,null,chopped&&!even);
  }
  if(id==='angular'){
    if(soft)return part(even?null:'keys');
    return part(even?null:'short',full && b===3?'saws':null,loud && (even || chopped));
  }
  if(id==='drift'){
    const sky=loud && (answer || !first);
    return part(!even && !chopped && (!loud || full)?'keys':null,sky?'saws':'pad');
  }
  if(id==='intimate'){
    const held=(!first || answer) && !chopped?'pad':null;
    return part(!even && !soft?(loud && full?'short':'keys'):null,held);
  }
  if(soft)return part('keys',answer?'pad':null);
  if(!loud && !rise && first){
    const clipped=style===3 && !(turning && b===0);
    return part(clipped?'short':'keys',clipped && answer?null:'pad');
  }
  return part(even?'pulses':'short',full && !even?'saws':null,loud&&(!first||answer));
}
