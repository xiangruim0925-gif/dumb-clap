'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Duel=require('../src/duel.js');
const B=require('../balance.cjs');

test('six live heroes, removed move remains unavailable, same legal gameplay IDs',()=>{
  assert.deepEqual(Object.keys(Duel.heroes),['queen','bear','mantis','hole','donkey','medic']);
  const [hole,bear]=Duel.start(['hole','bear']);
  assert.deepEqual(Duel.skillsFor(hole),[0,1,2,3,6]);
  assert.equal(Duel.resolve([{...hole,energy:2},{...bear,energy:2}],[5,2]).used[0],0);
  const moves=[[0,0],[6,0],[6,2],[6,2],[0,0],[6,2]];
  const Replay=require('../src/replay.js');
  for(const flip of [false,true]) {
    const heroes=flip?['bear','hole']:['hole','bear'];
    let state=Duel.start(heroes);
    const rec=Replay.create(heroes);
    for(const raw of moves) {
      const move=flip?[...raw].reverse():raw;
      const result=Duel.resolve(state,move);
      Replay.append(rec,result.used);
      state=result.next;
    }
    assert.equal(state[flip?0:1].life,0);
    assert.equal(state[flip?1:0].life,3);
    assert.deepEqual(Replay.frames(rec).at(-1).after,state);
  }
});
test('mirror is not two copies of a sample; timeout accounting has separate rates',()=>{
  const x=B.roundRobin({games:19,maxRounds:1});
  assert.equal(x.matchups['hole/hole'].games,19);
  assert.equal(x.overall.hole.games,190);
  const p=x.matchups['bear/hole'];
  assert.deepEqual([p.wins,p.losses,p.draws,p.winRate,p.timeoutRate,p.score],[0,0,38,0,1,.5]);
});
test('known mixed game has exact bounds and the solver brackets the result',()=>{
  const e=B.equilibrium([[1,0],[0,1]],3000);
  assert.deepEqual([e.value,e.lower,e.upper,e.solverGap],[.5,.5,.5,0]);
  const p=B.mixedRoundRobin({games:4,iterations:3000,maxRounds:12}).matchups['bear/hole'];
  assert.ok(p.lower<=p.value+1e-12 && p.upper>=p.value-1e-12);
  assert.equal(p.cells[0][0].games,8);
  assert.ok(p.timeoutRate>=0 && p.timeoutRate<=1);
  assert.throws(()=>B.play('aobing','hole'),/Unknown hero/);
});

test('mantis starts at zero and breaks after two charges',()=>{
  for(const hero of Object.keys(Duel.heroes))assert.equal(Duel.start([hero])[0].energy,0);
  let pair=Duel.start(['mantis','bear']);
  assert.equal(Duel.costFor(pair[0],3),2);
  assert.equal(Duel.canUse(pair[0],3),false);
  pair=Duel.resolve(pair,[0,1]).next;
  assert.equal(Duel.canUse(pair[0],3),false);
  pair=Duel.resolve(pair,[0,1]).next;
  assert.equal(Duel.canUse(pair[0],3),true);
  const r=Duel.resolve(pair,[3,1]);
  assert.equal(r.kind,'break');assert.equal(r.next[0].energy,0);assert.equal(r.next[1].life,2);
});

test('exclude omits an opponent from both pairings and the overall denominator without removing the hero',()=>{
  const options={exclude:['donkey'],games:3,maxRounds:12,iterations:1500};
  for(const x of [B.roundRobin(options),B.mixedRoundRobin(options)]){
    assert.ok(!x.heroes.includes('donkey'));
    assert.equal(x.heroes.length,5);
    assert.ok(!Object.keys(x.matchups).some(k=>k.includes('donkey')));
  }
  assert.ok(Duel.heroes.donkey);
});


test('海洞 F 破防耗三能量，Q 洞仍先免费两次',()=>{
  let [hole,bear]=Duel.start(['hole','bear']);
  const slots=Duel.skillsFor(hole);
  assert.equal(slots['asdfq'.indexOf('f')],3);assert.equal(slots['asdfq'.indexOf('q')],6);
  assert.equal(Duel.canUse({...hole,energy:2},3),false);
  const r=Duel.resolve([{...hole,energy:3},bear],[3,1]);
  assert.equal(r.kind,'break');assert.equal(r.next[0].energy,0);assert.equal(r.next[1].life,2);
  for(let i=0;i<2;i++){hole=Duel.resolve([hole,bear],[6,0]).next[0];assert.equal(hole.energy,0);}
  assert.equal(Duel.canUse(hole,6),false);assert.equal(Duel.costFor(hole,6),1);
});
