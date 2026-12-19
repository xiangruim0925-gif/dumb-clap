const { test } = require('node:test');
const assert = require('node:assert/strict');
const Duel = require('../src/duel.js');
const Replay = require('../src/replay.js');

function record(heroes, rounds) {
  const recording = Replay.create(heroes);
  const expected = [];
  let players = Duel.start(heroes);
  for (const choices of rounds) {
    const result = Duel.resolve(players, choices);
    Replay.append(recording, result.used);
    expected.push({ before: players, result, after: result.next });
    players = result.next;
  }
  return { recording, expected };
}

test('replay records its own heroes and choices', () => {
  const heroes = ['queen','bear'];
  const choices = [4,1];
  const recording = Replay.create(heroes);
  heroes[0] = 'mantis';
  Replay.append(recording, choices);
  choices[0] = 0;
  assert.deepEqual(recording, {
    version: 1,
    heroes: ['queen','bear'],
    rounds: [{ choices: [4,1] }]
  });
});

test('reconstructed frames exactly match poison, advantage, break, clashes and tide', () => {
  const matches = [
    { heroes:['queen','bear'], rounds:[[4,1],[4,1]], kind:'poison', winner:1 },
    { heroes:['bear','queen'], rounds:[[0,0],[2,2]], kind:'advantage', winner:-1 },
    { heroes:['mantis','queen'], rounds:[[0,0],[0,0],[3,1]], kind:'break', winner:-1 },
    { heroes:['bear','mantis'], rounds:[[0,0],[0,0],[0,0],[3,3]], kind:'advantage', winner:-1 },
    { heroes:['aobing','queen'], rounds:[[0,0],[5,2]], kind:'clash', winner:-1 },
    { heroes:['aobing','bear'], rounds:[[0,0],[5,0],[1,0],[5,1]], kind:'tide', winner:-1 },
    { heroes:['hole','bear'], rounds:[[0,0],[6,2]], kind:'counter', winner:-1 },
    { heroes:['hole','bear'], rounds:[[0,0],[0,0],[0,0],[6,3]], kind:'counter', winner:-1 }
  ];
  for (const match of matches) {
    const { recording, expected } = record(match.heroes, match.rounds);
    const snapshot = JSON.stringify(recording);
    const actual = Replay.frames(recording);
    assert.deepEqual(actual, expected);
    assert.equal(actual.at(-1).result.kind, match.kind);
    assert.equal(actual.at(-1).result.winner, match.winner);
    assert.equal(JSON.stringify(recording), snapshot);
  }
});

test('actual fallback choices replay identically and every intermediate state is seekable', () => {
  const { recording, expected } = record(['mantis','queen'], [
    [null,3], [2,3], [0,0], [0,0], [3,1]
  ]);
  const frames = Replay.frames(recording);
  assert.deepEqual(frames[0].result.used, [0,0]);
  assert.deepEqual(frames[1].result.used, [2,0]);
  for (let i=0; i<frames.length; i++) {
    assert.deepEqual(Replay.frames(recording)[i], expected[i]);
  }
});

test('2x handles missed animation frames, poison and restart/seek cue order',()=>{
  const {recording}=record(['queen','bear'],[[4,1],[4,1]]);
  const events=[];
  const p=Replay.player(recording,600,0,(...e)=>events.push(e),false);
  p.setSpeed(2,0);
  p.tick(600);p.tick(1200);p.tick(1650);
  assert.equal(p.view.result.kind,'poison');
  assert.equal(p.view.result.previousLife,3);
  p.tick(1800);
  assert.equal(p.ended,true);
  assert.deepEqual(events.filter(e=>e[0]==='cue'),[['cue',false],['cue',true],['cue',false],['cue',true]]);
  assert.deepEqual(events.at(-1),['finish',false]);
  p.toggle(3000);
  assert.deepEqual(events.at(-1),['cue',false]);
  const count=events.length;
  p.toggle(3050);p.tick(6400);p.toggle(7000);
  assert.equal(events.length,count);
  p.seek(1);p.toggle(8000);
  assert.equal(events.length,count+1);
  assert.deepEqual(events.at(-1),['cue',false]);
  p.setSpeed(.5,8000);p.tick(9000);assert.equal(p.view.stage,'play');
});

test('duplicate and missing room reveals never introduce guessed choices',()=>{
  const {recording,expected}=record(['mantis','queen'],[[0,4],[0,0],[3,1]]);
  const rec=Replay.create(recording.heroes);
  assert.equal(Replay.capture(rec,{round:1,choice:4,stage:'play'}),false);
  assert.equal(Replay.capture(rec,{round:1,result:expected[0].result}),true);
  assert.equal(Replay.capture(rec,{round:1,result:expected[0].result}),false);
  assert.equal(Replay.capture(rec,{round:3,players:expected[2].before}),false);
  assert.equal(Replay.capture(rec,{round:3,result:expected[2].result}),true);
  assert.deepEqual(Replay.frames(rec),[expected[0],expected[2]]);
  const p=Replay.player(rec,850,0,()=>{},true);
  p.seek(1);assert.equal(p.view.round,3);
});
