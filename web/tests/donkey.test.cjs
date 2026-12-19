'use strict';
const test=require('node:test'), a=require('node:assert/strict');
const Duel=require('../src/duel'), Replay=require('../src/replay'), B=require('../balance.cjs');
const K=Duel.KICK;
function ready(foe='bear'){
 const [d,o]=Duel.start(['donkey',foe]);
 return [{...d,life:1,grit:2,energy:0},{...o,energy:3}];
}
const never=()=>{throw Error('Unexpected RNG draw');};
test('two hits charge Q; ordinary clashes lose even at power 2; mirror ties',()=>{
 for(const foe of ['queen','bear','mantis','hole']){
  let p=Duel.start(['donkey',foe]).map(x=>({...x,energy:7}));
  const r=Duel.resolve(p,[2,2],never);
  a.equal(r.kind,'donkey_loss');a.equal(r.hit,0);a.equal(r.next[0].grit,1);
  a.equal(Duel.canUse(r.next[0],K),false);
  const t=Duel.resolve(r.next,[0,2],never);
  a.equal(t.next[0].grit,2);a.equal(Duel.canUse(t.next[0],K),true);
  if(foe!=='hole')a.equal(Duel.resolve(p,[3,3],never).kind,'donkey_loss');
  a.equal(Duel.resolve([...p].reverse(),[2,2],never).hit,1);
 }
 const p=ready('donkey').map((x,i)=>({...x,energy:3,grit:2,life:i?3:1}));
 a.equal(Duel.resolve(p,[2,2],never).kind,'clash');a.equal(Duel.resolve(p,[3,3],never).kind,'clash');
 const clash=Duel.resolve(p,[K,K],never);
 a.equal(clash.kind,'clash');a.ok(clash.next.every(x=>x.kickSpent));
});
test('Q counter checks exactly once, 0.50 is not a knockout, no self-damage',()=>{
 for(const [h,attack] of [['queen',4],['bear',2]])for(const roll of [0,.4999,.5,.99])for(const flip of [false,true]){
  let p=ready(h);let moves=[K,attack];const d=flip?1:0,o=1-d;
  if(flip){p.reverse();moves.reverse();}
  let draws=0;
  const r=Duel.resolve(p,moves,()=>{draws++;return roll;});
  a.equal(draws,1);a.equal(r.roll,roll);a.equal(r.hit,o);
  a.equal(r.next[d].life,1);a.equal(r.next[d].energy,0);
  a.equal(r.next[d].kickSpent,true);a.equal(Duel.canUse(r.next[d],K),false);
  a.equal(r.next[o].life,roll<.5?0:2);
  a.equal(r.kind,roll<.5?'kick_ko':'kick_counter');
 }
});
test('charge loses one life; block and hole absorb; break defeats Q; no roll',()=>{
 for(const [foe,reply,kind,hit] of [['bear',0,'hit',1],['bear',1,'block',-1],['bear',3,'break',0],['hole',6,'block',-1]]){
  const r=Duel.resolve(ready(foe),[K,reply],never);
  a.equal(r.kind,kind);a.equal(r.hit,hit);a.equal(r.next[0].kickSpent,true);
  if(reply===6)a.equal(r.next[1].energy,4);
 }
});
test('replay persists both sides of the probability threshold',()=>{
 for(const roll of [.2,.8]) {
   const rec=Replay.create(['donkey','bear']);let p=Duel.start(rec.heroes);
   for(const moves of [[0,0],[0,2],[0,0],[0,0],[0,2],[K,2]]){
    const r=Duel.resolve(p,moves,()=>roll);Replay.append(rec,r.used,r.roll);p=r.next;
   }
   const final=Replay.frames(JSON.parse(JSON.stringify(rec))).at(-1);
   a.equal(final.result.roll,roll);a.equal(final.result.kind,roll<.5?'kick_ko':'kick_counter');a.deepEqual(final.after,p);
 }
});
test('seeded evaluator includes Q and gives stable results in all five policies',()=>{
 for(let i=0;i<30;i++)for(const policy of B.policies){
   const opts=['donkey','queen',policy,'cpu',i];
   a.deepEqual(B.play(...opts),B.play(...opts));
 }
});
