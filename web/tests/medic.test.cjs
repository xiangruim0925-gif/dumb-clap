'use strict';
const test=require('node:test'), eq=require('node:assert/strict');
const D=require('../src/duel'), R=require('../src/replay');
const N=D.NEEDLE, none=()=>{throw Error('Do not roll for needle');};
function state(foe='queen'){
 const [m,o]=D.start(['medic',foe]);
 return [{...m,life:2,energy:4},{...o,energy:4}];
}
test('full health can use Q without overhealing; legal hits cost 2, heal 1, and no count limits the third or fourth use',()=>{
 const p=state();eq.equal(D.canUse({...p[0],life:3},N),true);
 eq.equal(D.canUse({...p[0],life:0},N),false);
 eq.equal(D.canUse({...p[0],energy:1},N),false);
 const r=D.resolve(p,[N,0],none);
 eq.equal(r.kind,'needle_hit');eq.equal(r.healed,0);
 eq.deepEqual([r.next[0].life,r.next[0].energy,r.next[1].life],[3,2,2]);
 let repeat=[{...p[0],energy:8},p[1]];
 for(let i=0;i<4;i++){const x=D.resolve(repeat,[N,1],none);eq.equal(x.used[0],N);eq.equal(x.kind,'block');eq.equal(x.next[0].life,2);repeat=x.next;}
 eq.equal(repeat[0].energy,0);eq.equal(D.canUse(repeat[0],N),false);
});
test('guard, Hole, and equal strike or sting do not heal; guaranteed two sides',()=>{
 const cases=[['queen',1,'block',2],['hole',6,'block',2],['mantis',2,'clash',2],['queen',4,'clash',2]];
 for(const [hero,enemyMove,kind,life] of cases)for(const flipped of [false,true]){
   const p=state(hero), moves=[N,enemyMove], med=flipped?1:0;
   if(flipped){p.reverse();moves.reverse();}
   const r=D.resolve(p,moves,none);
   eq.equal(r.kind,kind);eq.equal(r.next[med].life,life);eq.equal(r.next[med].energy,2);eq.equal(r.healed,undefined);
   if(hero==='hole')eq.equal(r.next[1-med].energy,5);
 }
});
test('needle beats an equal-power donkey and Q cannot proc against it; no revive after lethal break',()=>{
 let p=state('donkey');p[1]={...p[1],life:1,grit:2};
 for(const kick of [2,D.KICK]){
  const r=D.resolve(p,[N,kick],none);
  eq.equal(r.kind,'needle_hit');eq.equal(r.winner,0);eq.equal(r.next[0].life,3);
 }
 p=state('mantis');p[0].life=1;
 p[0].energy=1; // No needle available: lethal break remains lethal.
 const dead=D.resolve(p,[N,3],none);
 eq.equal(dead.winner,1);eq.equal(dead.next[0].life,0);eq.equal(dead.healed,undefined);
});
test('live healing matches deterministic replays and ordinary moves still work',()=>{
 const recording=R.create(['medic','queen']);
 let p=D.start(recording.heroes);
 for(const moves of [[0,4],[0,0],[N,0]]){
  const r=D.resolve(p,moves,none);R.append(recording,r.used,r.roll);p=r.next;
 }
 const end=R.frames(JSON.parse(JSON.stringify(recording))).at(-1);
 eq.equal(end.result.kind,'needle_hit');eq.deepEqual(end.after,p);
});


test('回春针截熊普攻和破防：两边换座都只伤对手、中医回血',()=>{
  for(const [hero,move] of [['bear',2],['bear',3],['mantis',3],['queen',3]])for(const flip of [false,true]){
    const p=state(hero), moves=[N,move], med=flip?1:0;
    if(flip){p.reverse();moves.reverse();}
    const r=D.resolve(p,moves,none);
    eq.equal(r.kind,'needle_hit');eq.equal(r.intercepted,true);
    eq.equal(r.healed,med);eq.equal(r.hit,1-med);
    eq.equal(r.next[1-med].life,2);eq.equal(r.next[med].life,3);
    eq.equal(r.next[med].energy,3);
  }
});


test('截招返能也要先有 2 点，且回放保留回血与返能',()=>{
  const initial=state('bear');
  const unavailable=D.resolve([{...initial[0],energy:1},initial[1]],[N,2],none);
  eq.equal(unavailable.used[0],0);
  const rec=R.create(['medic','bear']);
  let p=D.start(rec.heroes);
  for(const moves of [[0,0],[0,2],[0,0],[N,2]]){
    const r=D.resolve(p,moves,none);R.append(rec,r.used,r.roll);p=r.next;
  }
  const last=R.frames(rec).at(-1);
  eq.equal(last.result.intercepted,true);
  eq.equal(last.after[0].life,3);
  eq.equal(last.after[0].energy,2);
  eq.deepEqual(last.after,p);
});


test('满血可用回春针，伤敌和截招返能生效但不假报回血',()=>{
  for(const move of [0,2,3]){
    const ps=state('bear');ps[0].life=3;
    const r=D.resolve(ps,[N,move],none);
    eq.equal(r.kind,'needle_hit');eq.equal(r.healed,undefined);
    eq.equal(r.next[0].life,3);eq.equal(r.next[1].life,2);
    eq.equal(r.next[0].energy,move===0?2:3);
  }
});
