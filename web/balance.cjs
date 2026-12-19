'use strict';
const Duel=require('./src/duel.js');
const policies=['uniform','tempo','aggressive','defensive','cpu'];
const weights={
  uniform:[1,1,1,1,1,1,1,1,1],
  tempo:[4,1,3,3,4,3,3,6,5],
  aggressive:[1,.3,4,5,5,4,2,8,7],
  defensive:[3,5,1,2,2,2,4,4,5]
};
function random(seed) {
  return()=>{
    seed|=0;seed=seed+0x6D2B79F5|0;
    let t=Math.imul(seed^seed>>>15,1|seed);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return((t^t>>>14)>>>0)/4294967296;
  };
}
function choose(policy,other,self,past,next) {
  if(policy==='cpu')return Duel.cpu([other,self],past,next);
  const available=weights[policy].map((weight,i)=>Duel.canUse(self,i)?weight:0);
  let n=next()*available.reduce((a,b)=>a+b,0);
  for(let i=0;i<available.length;i++) {
    n-=available[i];
    if(n<0)return i;
  }
  return 0;
}
function play(blue,red,bluePolicy='cpu',redPolicy='cpu',seed=1,maxRounds=100) {
  if(!Object.hasOwn(Duel.heroes,blue)||!Object.hasOwn(Duel.heroes,red))throw Error('Unknown hero');
  if(!policies.includes(bluePolicy)||!policies.includes(redPolicy))throw Error('Unknown policy');
  let players=Duel.start([blue,red]);
  const next=[random(seed),random(seed^0x9e3779b9)],past=[[],[]],roll=random(seed^0x2476c1bd);
  for(let round=1;round<=maxRounds;round++) {
    const choices=[
      choose(bluePolicy,players[1],players[0],past[1],next[0]),
      choose(redPolicy,players[0],players[1],past[0],next[1])
    ];
    const result=Duel.resolve(players,choices,roll);
    players=result.next;
    for(let i=0;i<2;i++)past[i]=[...past[i],result.used[i]].slice(-4);
    if(result.winner!==-1)return {winner:result.winner,rounds:round};
  }
  return {winner:-1,rounds:maxRounds};
}
function ordered(blue,red,{games=1000,bluePolicy='cpu',redPolicy='cpu',seed=0,maxRounds=100}={}) {
  let wins=0,losses=0,draws=0,totalRounds=0;
  for(let i=0;i<games;i++) {
    const result=play(blue,red,bluePolicy,redPolicy,(seed|0)+Math.imul(i+1,0x45d9f3b),maxRounds);
    if(result.winner===0)wins++;
    else if(result.winner===1)losses++;
    else draws++;
    totalRounds+=result.rounds;
  }
  return {games,wins,losses,draws,winRate:wins/games,timeoutRate:draws/games,score:(wins+draws/2)/games,rounds:totalRounds/games};
}
function combined(ab,ba) {
  const games=ab.games+ba.games,wins=ab.wins+ba.losses,draws=ab.draws+ba.draws;
  return {games,wins,losses:ab.losses+ba.wins,draws,winRate:wins/games,timeoutRate:draws/games,score:(wins+draws/2)/games,
    rounds:(ab.rounds*ab.games+ba.rounds*ba.games)/games};
}
function roster(options) {
  const all=Object.keys(Duel.heroes), excluded=options.exclude??[];
  if(excluded.some(h=>!Object.hasOwn(Duel.heroes,h)))throw Error('Unknown excluded hero');
  const heroes=all.filter(h=>!excluded.includes(h));
  if(heroes.length<2)throw Error('At least two heroes are required');
  return heroes;
}
function roundRobin(options={}) {
  const heroes=roster(options),results={};
  for(const blue of heroes)for(const red of heroes)
    results[blue+'/'+red]=ordered(blue,red,options);
  const matchups={},overall={};
  for(let i=0;i<heroes.length;i++)for(let j=i;j<heroes.length;j++) {
    const blue=heroes[i],red=heroes[j];
    const ab=results[blue+'/'+red],ba=results[red+'/'+blue];
    matchups[blue+'/'+red]=blue===red
      ? {...ab,mirror:true}
      : {...combined(ab,ba),seatGap:ab.score-(1-ba.score)};
  }
  for(const hero of heroes) {
    let wins=0,losses=0,draws=0,games=0;
    for(const other of heroes) {
      if(hero===other)continue;
      const forward=results[hero+'/'+other],reverse=results[other+'/'+hero];
      wins+=forward.wins+reverse.losses;losses+=forward.losses+reverse.wins;
      draws+=forward.draws+reverse.draws;games+=forward.games+reverse.games;
    }
    overall[hero]={games,wins,losses,draws,winRate:wins/games,timeoutRate:draws/games,score:(wins+draws/2)/games};
  }
  return {heroes,ordered:results,matchups,overall};
}
function matchupCells(blue,red,options={}) {
  return policies.map(bluePolicy=>policies.map(redPolicy=>{
    const ab=ordered(blue,red,{...options,bluePolicy,redPolicy});
    // Keep each policy with its hero, not with the seat.
    const ba=ordered(red,blue,{...options,bluePolicy:redPolicy,redPolicy:bluePolicy});
    return {...combined(ab,ba),seatGap:ab.score-(1-ba.score)};
  }));
}
function mixedMatrix(blue,red,options={}) {
  return matchupCells(blue,red,options).map(row=>row.map(cell=>cell.score));
}
function equilibrium(matrix,iterations=100000) {
  const n=matrix.length,rowRegret=Array(n).fill(0),columnRegret=Array(n).fill(0);
  const rowSum=Array(n).fill(0),columnSum=Array(n).fill(0);
  const strategy=regret=>{
    const positive=regret.map(x=>Math.max(0,x)),sum=positive.reduce((a,b)=>a+b,0);
    return sum>0?positive.map(x=>x/sum):positive.map(()=>1/n);
  };
  for(let t=0;t<iterations;t++) {
    const row=strategy(rowRegret),column=strategy(columnRegret);
    const rowValues=matrix.map(values=>values.reduce((sum,x,j)=>sum+x*column[j],0));
    const columnValues=Array(n).fill(0).map((_,j)=>
      matrix.reduce((sum,values,i)=>sum+values[j]*row[i],0));
    const rowValue=rowValues.reduce((sum,x,i)=>sum+x*row[i],0);
    const columnValue=columnValues.reduce((sum,x,i)=>sum+x*column[i],0);
    for(let i=0;i<n;i++) {
      rowRegret[i]+=rowValues[i]-rowValue;
      columnRegret[i]+=columnValue-columnValues[i];
      rowSum[i]+=row[i];columnSum[i]+=column[i];
    }
  }
  const row=rowSum.map(x=>x/iterations),column=columnSum.map(x=>x/iterations);
  const value=matrix.reduce((sum,values,i)=>
    sum+values.reduce((part,x,j)=>part+x*column[j],0)*row[i],0);
  const lower=Math.min(...column.map((_,j)=>matrix.reduce((sum,a,i)=>sum+a[j]*row[i],0)));
  const upper=Math.max(...matrix.map(a=>a.reduce((sum,x,j)=>sum+x*column[j],0)));
  return {value,row,column,lower,upper,solverGap:upper-lower};
}
function mixedRoundRobin(options={}) {
  const heroes=roster(options),matchups={},overall=Object.fromEntries(heroes.map(hero=>[hero,0]));
  for(let i=0;i<heroes.length;i++)for(let j=i+1;j<heroes.length;j++) {
    const blue=heroes[i],red=heroes[j],cells=matchupCells(blue,red,options);
    const matrix=cells.map(row=>row.map(cell=>cell.score));
    const result=equilibrium(matrix,options.iterations||100000);
    const timeoutRate=cells.reduce((sum,row,i)=>sum+row.reduce((part,cell,j)=>
      part+result.row[i]*result.column[j]*cell.timeoutRate,0),0);
    const seatGap=cells.reduce((sum,row,i)=>sum+row.reduce((part,cell,j)=>
      part+result.row[i]*result.column[j]*cell.seatGap,0),0);
    matchups[blue+'/'+red]={...result,matrix,cells,timeoutRate,seatGap};
    overall[blue]+=result.value;overall[red]+=1-result.value;
  }
  for(const hero of heroes)overall[hero]/=heroes.length-1;
  return {heroes,policies,matchups,overall};
}
const percent=value=>(100*value).toFixed(1)+'%';
function mix(values) {
  return values.map((value,i)=>[policies[i],value]).filter(([,value])=>value>=.01)
    .map(([name,value])=>name+' '+percent(value)).join(', ');
}
function print(result) {
  const {heroes,matchups,overall}=result;
  console.log('hero'.padEnd(9)+heroes.map(hero=>hero.padStart(9)).join('')+'   mean score');
  for(const blue of heroes) {
    const cells=heroes.map(red=>{
      if(blue===red)return '  ·  ';
      const key=blue+'/'+red,reverse=red+'/'+blue,direct=matchups[key],opposite=matchups[reverse];
      return percent(direct?(direct.score??direct.value):1-(opposite.score??opposite.value));
    });
    console.log(blue.padEnd(9)+cells.map(cell=>cell.padStart(9)).join('')+'   '+percent(overall[blue].score??overall[blue]));
  }
}
function main() {
  let mode='cpu',games=1000,maxRounds=100,seed=0,json=false,exclude=[];
  for(const arg of process.argv.slice(2)) {
    if(arg==='--json')json=true;
    else if(arg.startsWith('--exclude='))exclude.push(...arg.slice(10).split(','));
    else if(arg.startsWith('--mode='))mode=arg.slice(7);
    else if(arg.startsWith('--games='))games=Number(arg.slice(8));
    else if(arg.startsWith('--max-rounds='))maxRounds=Number(arg.slice(13));
    else if(arg.startsWith('--seed='))seed=Number(arg.slice(7));
    else throw Error('Unknown option: '+arg);
  }
  if(!['cpu','mixed','all'].includes(mode)||!Number.isSafeInteger(games)||games<1||
    !Number.isSafeInteger(maxRounds)||maxRounds<1||!Number.isSafeInteger(seed))
    throw Error('Use --mode=cpu|mixed|all, positive integer --games/--max-rounds, and integer --seed');
  const options={games,maxRounds,seed,exclude},result={options:{mode,...options}};
  if(mode==='cpu'||mode==='all')result.cpu=roundRobin(options);
  if(mode==='mixed'||mode==='all')result.mixed=mixedRoundRobin(options);
  if(json)console.log(JSON.stringify(result,null,2));
  else {
    for(const name of ['cpu','mixed'])if(result[name]) {
      console.log('\n'+name.toUpperCase()+' · '+games+' games per direction'+(name==='mixed'?' per policy pairing':''));
      console.log('Score = (wins + 0.5 × timeouts) / games; not raw win rate. Mirror omitted from averages.');
      print(result[name]);
      if(name==='mixed')for(const [pair,value] of Object.entries(result.mixed.matchups))
        console.log(pair+': '+percent(value.value)+' · '+mix(value.row)+' vs '+mix(value.column)+' · timeout '+percent(value.timeoutRate)+' · solver gap '+percent(value.solverGap));
    }
  }
}
if(require.main===module) {
  try{main();}catch(error){console.error(error.message);process.exitCode=1;}
}
module.exports={policies,play,ordered,combined,roundRobin,mixedMatrix,equilibrium,mixedRoundRobin};
