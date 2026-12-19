'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {handle}=require('../wechat/cloudfunctions/friendRoom/service');
const {TIME}=require('../src/room');

// The fake supports exactly the document operations used by the deployed handler.
// Overlapping reads return separate snapshots to force a compare-and-swap retry.
function setup({readFault=false}={}){
  const docs=new Map();
  let now=100000,contention=0,serial=456780;
  const db={
    command:{lt:n=>({lt:n})},
    collection(name){
      assert.equal(name,'dumb_clap_rooms');
      return {
        async add({data}){
          if(docs.has(data._id))throw Error('duplicate');
          docs.set(data._id,data);
        },
        where(filter){
          const find=()=>[...docs.values()].filter(doc=>Object.entries(filter).every(([k,v])=>
            typeof v==='object'?doc[k]<v.lt:doc[k]===v));
          return {
            limit(){return this;},
            async count(){return {total:find().length};},
            async get(){
              if(readFault)throw Error('cannot read documents');
              const data=find().map(v=>({...v}));await Promise.resolve();return {data};
            },
            async update({data}){
              const hits=find();
              for(const hit of hits)Object.assign(hit,data);
              if(!hits.length)contention++;
              return {stats:{updated:hits.length}};
            },
            async remove(){
              const hits=find();
              for(const hit of hits)docs.delete(hit._id);
              return {stats:{removed:hits.length}};
            }
          };
        }
      };
    }
  };
  const send=(id,op,args={},generate=()=>String(++serial))=>
    handle(db,id,{op,code:'456781',...args},()=>now,generate);
  return {db,docs,send,advance:n=>now+=n,conflicts:()=>contention};
}
function loadEntry(file,mocks,wx){
  const mod={exports:{}};
  const source=fs.readFileSync(path.join(__dirname,'..','wechat',file),'utf8');
  new Function('require','module','exports','wx',source)(id=>mocks[id],mod,mod.exports,wx);
  return mod.exports;
}
function phone(env,cloud,incoming,platform='ios'){
  let host;
  const wx={
    getDeviceInfo:()=>({platform}),createCanvas:()=>({}),cloud,
    getLaunchOptionsSync:()=>({query:{room:incoming}}),
    onWindowResize(){},onHide(){},onShow(){},onTouchStart(){},
    shareAppMessage:payload=>payload,
    request:()=>assert.fail('A phone must never send a request to localhost')
  };
  loadEntry('game/game.js',{'./src/environment':env,'./src/mini':h=>{
    host=h;return {ready:Promise.resolve()};
  }},wx);
  return host;
}
test('WeChat setup errors expose only the numeric code in DevTools and keep reconnection possible',async()=>{
  const error=Object.assign(new Error('cloud.callFunction:fail Error: errCode: -601034 | errMsg: private-details'),{errCode:-1});
  const cloud={init(){},async callFunction(){throw error;}};
  const simulator=phone('game-env',cloud,undefined,'devtools');
  assert.deepEqual(await simulator.send({op:'create'}),{error:'请先开通微信云开发（-601034）'});
  const mobile=phone('game-env',cloud);
  assert.deepEqual(await mobile.send({op:'join',code:'123456'}),{error:'好友房暂未开放，可先玩人机练习'});
  await assert.rejects(mobile.send({op:'state'}),e=>e===error);
  cloud.callFunction=async()=>({result:{code:'123456'}});
  assert.equal((await simulator.send({op:'create'})).code,'123456');
});
test('WeChat transport and function check AppID, derive identity from context, share only the room',async()=>{
  const {db}=setup();
  const wxContext={APPID:'other-app',OPENID:'wx-friend-1'};
  const sdk={init(){},database:()=>db,getWXContext:()=>wxContext};
  const {main}=loadEntry('cloudfunctions/friendRoom/index.js',{
    'wx-server-sdk':sdk,'./generated/appid':'game-app','./service':{handle}
  });
  let initializations=0;
  const cloud={
    init(opts){assert.equal(opts.env,'game-env');initializations++;},
    async callFunction({name,data}){
      assert.equal(name,'friendRoom');
      assert.equal(data.id,undefined);assert.equal(data.OPENID,undefined);
      return {result:await main(data)};
    }
  };
  const first=phone('game-env',cloud);
  assert.ok((await first.send({op:'create',id:'fake'})).error);
  wxContext.APPID='game-app';
  const {code}=await first.send({op:'create',hero:'queen',id:'fake',OPENID:'spoof'});
  assert.match(code,/^[1-9]\d{5}$/);
  assert.equal(initializations,1);
  const invite=first.share(code);
  assert.equal(invite.query,'room='+code);
  wxContext.OPENID='wx-friend-2';
  const second=phone('game-env',cloud,code);
  const joined=await second.send({op:'join',code:second.incoming,hero:'bear',id:'fake'});
  assert.deepEqual(joined.seats.map(p=>p.hero),['bear','queen']);
  assert.ok((await phone('',null).send({op:'create'})).error);
  assert.ok((await phone('game-env',null).send({op:'join',code})).error);
});
test('staged deployment stays closed until the operator sets the AppID',async()=>{
  const {db,docs}=setup();
  const sdk={init(){},database:()=>db,getWXContext:()=>({APPID:'wx0123456789abcdef',OPENID:'test-player'})};
  const previous=process.env.DUMB_CLAP_APPID;
  const load=()=>loadEntry('cloudfunctions/friendRoom/index.js',{
    'wx-server-sdk':sdk,'./generated/appid':'','./service':{handle}
  }).main;
  try {
    delete process.env.DUMB_CLAP_APPID;
    const unbound=load();
    const req={op:'create',APPID:'wx0123456789abcdef',DUMB_CLAP_APPID:'wx0123456789abcdef'};
    assert.match((await unbound(req)).error,/尚未绑定/);
    assert.equal(docs.size,0);
    process.env.DUMB_CLAP_APPID='wx0123456789abcdef';
    assert.match((await load()(req)).code,/^[1-9]\d{5}$/);
    assert.equal(docs.size,1);
  } finally {
    if(previous===undefined)delete process.env.DUMB_CLAP_APPID;
    else process.env.DUMB_CLAP_APPID=previous;
  }
});
test('hole rooms require roster five and keep older clients isolated',async()=>{
  const {send}=setup();
  const created=await send('a','create',{hero:'hole',roster:5});
  assert.equal(created.seats[0].hero,'hole');
  assert.match((await send('b','join',{hero:'bear',roster:4})).error,/版本/);
  const joined=await send('b','join',{hero:'bear',roster:5});
  assert.deepEqual(joined.seats.map(p=>p.hero),['bear','hole']);
});
test('real room rules keep legacy clients together and mirror repeatable tide on both phones',async()=>{
  const {send,advance}=setup();
  const current=(id,op,extra)=>send(id,op,{roster:5,...extra});
  const legacy=setup();
  await legacy.send('a','create',{hero:'queen'});
  assert.match((await legacy.send('b','join',{hero:'bear',roster:4})).error,/版本/);
  assert.equal((await legacy.send('c','join',{hero:'bear'})).seats[1].hero,'queen');
  await current('a','create',{hero:'aobing'});
  assert.match((await send('b','join',{hero:'bear'})).error,/版本/);
  const joined=await current('b','join',{hero:'bear'});
  assert.equal(joined.seats[1].hero,'aobing');
  await Promise.all(['a','b'].map(id=>current(id,'ready',{ready:true,match:0})));
  advance(TIME.lead);
  for(const [index,[m,n,kind]] of [[0,0,'charge'],[5,0,'undertow'],[0,0,'charge'],[5,1,'tide']].entries()){
    const move=(id,move,seq)=>current(id,'move',{move,match:1,round:index+1,seq});
    if(index===2)assert.equal((await move('a',5,1)).choice,5);
    if(index===3)assert.equal((await move('a',3,1)).choice,null);
    await move('a',m,2);await move('b',n,2);
    advance(TIME.pick);
    const me=await current('a','state'), peer=await current('b','state');
    assert.equal(me.result.kind,kind);
    assert.deepEqual(me.players,[...peer.players].reverse());
    assert.deepEqual(peer.result.used,[n,m]);
    if(m===5)assert.equal(peer.players[1].ebbing,undefined);
    if(kind==='undertow')assert.deepEqual(me.players.map(p=>p.energy),[2,1]);
    if(kind==='tide')assert.equal(peer.players[0].life,2);
    advance(TIME.show);
  }
});

test('OpenID, private choices, simultaneous ready and moves, second block poisons queen',async()=>{
  const {send,advance,docs,conflicts}=setup();
  const A='wx-queen',B='wx-bear';
  assert.equal((await send(A,'create',{hero:'queen'})).code,'456781');
  assert.ok((await send('', 'state',{id:A})).error);
  assert.ok((await send('intruder','state',{id:A,OPENID:A})).error);
  const peer=await send(B,'join',{hero:'bear',id:A});
  assert.deepEqual(peer.seats.map(p=>p.hero),['bear','queen']);
  assert.ok(!JSON.stringify(peer).includes('wx-'));
  assert.ok(!JSON.stringify([...docs.values()]).includes('wx-'));
  await Promise.all([A,B].map(id=>send(id,'ready',{match:0,ready:true})));
  advance(TIME.lead);
  const move=(id,round,move)=>send(id,'move',{move,match:1,seq:round,round});
  for(const round of [1,2]){
    await Promise.all([move(A,round,4),move(B,round,1)]);
    const view=await send(B,'state');
    assert.equal(view.choice,1);
    assert.equal(view.moves,undefined);
    assert.equal(view.seats[1].choice,undefined);
    advance(TIME.pick);
    const result=(await send(A,'state')).result;
    assert.deepEqual(result.used,[4,1]);
    assert.equal(result.kind,round===1?'block':'poison');
    advance(TIME.show);
    await send(B,'state');
  }
  assert.ok(conflicts()>=3);
  assert.equal((await send(B,'state')).winner,0);
  assert.equal((await send(A,'state')).winner,1);
});
test('one open seat is awarded only once, repeated join restores the same seat',async()=>{
  const {send}=setup();
  await send('a','create');
  const peers=['b','c'];
  const results=await Promise.all(peers.map(id=>send(id,'join',{hero:'mantis'})));
  assert.equal(results.filter(r=>!r.error).length,1);
  assert.equal((await send(peers[results.findIndex(r=>!r.error)],'join')).seats[0].hero,'mantis');
  assert.ok((await send('a','state',{code:{}})).error);
});
test('a failed query needs confirmation before treating a room as expired',async()=>{
  const {send,docs}=setup({readFault:true});
  assert.match((await send('b','join')).error,/房间已过期/);
  await send('a','create');
  await assert.rejects(send('a','state'),/cannot read documents/);
  await assert.rejects(send('b','join'),/cannot read documents/);
  assert.equal(docs.size,1);
});
test('polls save writes, stale rooms expire, duplicate codes cannot overwrite, last departure cleans up',async()=>{
  const {send,advance,docs}=setup();
  await send('a','create');
  const revision=()=>[...docs.values()][0].revision;
  const first=revision();
  advance(800);await send('a','state');
  assert.equal(revision(),first);
  advance(1150);await send('a','state');
  assert.notEqual(revision(),first);
  const codes=['456781','999999'];
  assert.equal((await send('b','create',{},()=>codes.shift())).code,'999999');
  assert.equal((await send('a','state')).code,'456781');
  assert.equal((await send('b','leave',{code:'999999'})).left,true);
  assert.equal(docs.size,1);
  assert.match((await send('a','join',{code:'999999'})).error,/房间已过期/);
  advance(TIME.ttl+1);
  assert.ok((await send('a','state')).error);
  await send('c','create');
  assert.equal(docs.size,1);
});
