'use strict';
const test=require('node:test'), a=require('node:assert/strict');
const D=require('../src/duel'),R=require('../src/replay');
test('蜂刺未被挡就返次数，不返能量；换边一致',()=>{
 for(const [opp,move,uses,stacks] of [['bear',0,2,0],['bear',1,1,1],['bear',2,2,0],['bear',3,2,0],['mantis',2,2,0],['hole',6,1,0],['medic',D.NEEDLE,2,0]])for(const swap of [false,true]){
  const p=D.start(['queen',opp]).map(x=>({...x,energy:4,life:2})),moves=[4,move];
  if(swap){p.reverse();moves.reverse();}
  const z=swap?1:0,r=D.resolve(p,moves);
  a.equal(r.next[z].stings,uses);a.equal(r.next[z].blocked,stacks);a.equal(r.next[z].energy,4);
 }
});
test('两次普通防御仍反噬；洞吸收不累计；回放同样结算',()=>{
 let p=D.start(['queen','bear']);const rec=R.create(['queen','bear']);
 for(let j=0;j<2;j++){const r=D.resolve(p,[4,1]);R.append(rec,r.used);p=r.next;}
 const last=R.frames(rec).at(-1);a.equal(last.result.kind,'poison');a.equal(last.result.winner,1);a.deepEqual(last.after,p);a.equal(p[0].stings,0);
 p=D.start(['queen','hole']);
 for(let j=0;j<2;j++)p=D.resolve(p,[4,6]).next;
 a.equal(p[0].life,3);a.equal(p[0].blocked,0);a.equal(p[0].stings,0);
});
test('螳螂轻击被普通防御挡住才返能，海洞吸收不返；中医普通防御不返能',()=>{
 for(const [x,y,m,n,energy] of [['mantis','bear',2,1,1],['mantis','hole',2,6,0],['mantis','queen',2,0,0],['medic','bear',1,2,1]]){
  const p=D.start([x,y]).map(z=>({...z,energy:1}));
  a.equal(D.resolve(p,[m,n]).next[0].energy,energy);
 }
});
