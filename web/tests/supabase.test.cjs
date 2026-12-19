'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {setup}=require('./supabase-memory.cjs');
const {TIME}=require('../src/room');
const A='a'.repeat(32),B='b'.repeat(32),C='c'.repeat(32);

test('cloud rooms validate clients, preserve privacy and award one open seat',async()=>{
  const {send,docs}=setup();
  assert.ok((await send('bad','create')).error);
  const created=await send(A,'create',{hero:'queen'});
  assert.equal(created.code,'456781');
  assert.equal(JSON.stringify([...docs.values()]).includes(A),false);
  const peers=['b','c'].map(id=>id.repeat(32));
  const results=await Promise.all(peers.map(id=>send(id,'join',{hero:'mantis'})));
  assert.equal(results.filter(r=>!r.error).length,1);
  const winner=peers[results.findIndex(r=>!r.error)];
  assert.equal((await send(winner,'join')).seats[0].hero,'mantis');
  assert.ok((await send(C,'state')).error);
  assert.equal(JSON.stringify([...docs.values()]).includes(B),false);
});

test('ready, private moves, poison and mirrored results use real room rules',async()=>{
  const {send,advance,conflicts}=setup();
  await send(A,'create',{hero:'queen'});
  await send(B,'join',{hero:'bear'});
  await Promise.all([A,B].map(id=>send(id,'ready',{ready:true,match:0})));
  advance(TIME.lead);
  for(const round of [1,2]) {
    await Promise.all([
      send(A,'move',{move:4,match:1,seq:round,round}),
      send(B,'move',{move:1,match:1,seq:round,round})
    ]);
    const hidden=await send(A,'state');
    assert.equal(hidden.moves,undefined);
    assert.equal(hidden.seats[1].choice,undefined);
    advance(TIME.pick);
    const mine=await send(A,'state'),peer=await send(B,'state');
    assert.deepEqual(mine.result.used,[4,1]);
    assert.deepEqual(peer.result.used,[1,4]);
    assert.deepEqual(mine.players,[...peer.players].reverse());
    assert.equal(mine.result.kind,round===1?'block':'poison');
    advance(TIME.show);
    await send(B,'state');
  }
  assert.equal((await send(A,'state')).winner,1);
  assert.equal((await send(B,'state')).winner,0);
  assert.ok(conflicts()>=1);
});

test('read-only polls save writes and stale rooms expire',async()=>{
  const {send,advance,docs}=setup();
  await send(A,'create');
  const revision=()=>[...docs.values()][0].revision;
  const first=revision();
  advance(800);await send(A,'state');
  assert.equal(revision(),first);
  advance(1150);await send(A,'state');
  assert.notEqual(revision(),first);
  advance(TIME.ttl+1);
  assert.match((await send(A,'state')).error,/房间已过期/);
  await send(C,'create');
  assert.equal(docs.size,1);
});

test('v2 rejoin restores the existing seat and keeps revealed moves mirrored',async()=>{
  const {send,advance}=setup();
  await send(A,'create',{hero:'queen'});
  await send(B,'join',{hero:'bear'});
  await Promise.all([A,B].map(id=>send(id,'ready',{ready:true,match:0})));
  advance(TIME.lead);
  await send(A,'move',{move:4,match:1,seq:1,round:1});
  const rejoined=await send(B,'join',{hero:'bear'});
  assert.equal(rejoined.error,undefined);
  assert.equal(rejoined.choice,null);
  assert.equal(rejoined.moves,undefined);
  await send(B,'move',{move:1,match:1,seq:1,round:1});
  advance(TIME.pick);
  const mine=await send(A,'state'),peer=await send(B,'state');
  assert.deepEqual(mine.result.used,[4,1]);
  assert.deepEqual(peer.result.used,[1,4]);
  assert.deepEqual(mine.players,[...peer.players].reverse());
});
