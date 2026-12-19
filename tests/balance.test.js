const { test } = require('node:test');
const assert = require('node:assert/strict');
const { play, ordered, roundRobin, mixedMatrix, equilibrium } = require('../scripts/balance.cjs');

test('seeded battles are reproducible and respect the round limit', () => {
  const first = play('bear','aobing','cpu','cpu',12345,20);
  assert.deepEqual(first,play('bear','aobing','cpu','cpu',12345,20));
  assert.ok(first.winner>=-1 && first.winner<=1);
  assert.ok(first.rounds>=1 && first.rounds<=20);
});

test('ordered samples and the round robin retain both sides and draws', () => {
  const sample = ordered('queen','bear',{games:12,bluePolicy:'uniform',redPolicy:'defensive'});
  assert.equal(sample.wins+sample.losses+sample.draws,12);
  assert.equal(sample.games,12);
  const result = roundRobin({games:3,maxRounds:20});
  const count=result.heroes.length;
  assert.equal(Object.keys(result.ordered).length,count*count);
  assert.equal(Object.keys(result.matchups).length,count*(count+1)/2);
  for(const hero of result.heroes) {
    assert.equal(result.matchups[hero+'/'+hero].score,.5);
    assert.equal(result.overall[hero].games,6*(count-1));
  }
});

test('mixed matrices combine both seating directions', () => {
  const matrix = mixedMatrix('bear','aobing',{games:4,maxRounds:20});
  assert.deepEqual(matrix.map(row=>row.length),[5,5,5,5,5]);
  for(const row of matrix)for(const value of row)assert.ok(value>=0 && value<=1);
});

test('equilibrium solves dominant rows and minimizing columns', () => {
  const rowDominant = equilibrium([[1,1],[0,0]],20000);
  assert.ok(rowDominant.value>.99);
  assert.ok(rowDominant.row[0]>.99);
  const columnDominant = equilibrium([[0,1],[0,1]],20000);
  assert.ok(columnDominant.value<.01);
  assert.ok(columnDominant.column[0]>.99);
  const symmetric = equilibrium([[1,0],[0,1]],50000);
  assert.ok(Math.abs(symmetric.value-.5)<.02);
});
