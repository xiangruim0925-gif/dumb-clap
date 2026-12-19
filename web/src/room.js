'use strict';
// The host owns time, choices and combat. The wire format is always "me first".
const Duel = require('./duel');
const TIME = { lead: 3000, pick: 3000, grace: 3000, show: 1100, reconnect: 15000, ttl: 30*60*1000 };
const validHero = id => typeof id==='string' && Object.prototype.hasOwnProperty.call(Duel.heroes,id);
const member = (id,hero,now) => ({ id, hero: validHero(hero) ? hero : 'queen', seen:now, ready:false });
function create(code,id,hero,now) {
  return {code, seats:[member(id,hero,now),null], stage:'lobby', match:0, round:0, updated:now};
}
function begin(room,now) {
  room.match++;
  room.round=1;
  room.players=Duel.start(room.seats.map(p=>p.hero));
  room.moves=[null,null];
  room.order=[0,0];
  room.stage='play';
  room.start=now+TIME.lead;
  room.result=null;
  room.winner=-1;
  room.reason='';
  for (const p of room.seats) p.ready=false;
}
function finish(room,winner,reason) {
  room.stage='end';
  room.reason=reason;
  room.winner=winner;
  room.moves=[null,null];
}
function reveal(room,at) {
  room.result=Duel.resolve(room.players,room.moves);
  if(room.result.kind==='poison')room.result.previousLife=room.players[room.result.hit].life;
  room.players=room.result.next;
  room.stage='show';
  room.start=at;
}
// Catch up to absolute deadlines even if a device slept or both clients were slow.
function advance(room,now) {
  while (room.stage==='play'||room.stage==='show') {
    const [a,b]=room.seats.map(p=>p.seen+TIME.reconnect);
    const expiry=Math.min(a,b);
    const until=Math.min(expiry,now);
    if(room.stage==='show') {
      if(now < room.start+TIME.show) return;
      if(room.result.winner>=0) return finish(room,room.result.winner,room.result.kind);
      if(until < room.start+TIME.show) return finish(room,a<b?1:0,'offline');
      room.round++;
      room.start+=TIME.show;
      room.moves=[null,null];
      room.order=[0,0];
      room.stage='play';
      room.result=null;
    } else {
      const end=room.start+TIME.pick+(room.moves.includes(null) ? TIME.grace : 0);
      if(until<end) {
        if(now>=expiry) finish(room,a<b?1:0,'offline');
        return;
      }
      reveal(room,end);
    }
  }
}
function view(room,side,now) {
  const pair=list=>side?[list[1],list[0]]:list;
  const index=i=>i<0 || !side ? i : 1-i;
  const out={code:room.code, now, stage:room.stage, match:room.match, round:room.round,
    seats:pair(room.seats).map(p=>p&&({hero:p.hero,ready:p.ready,online:now-p.seen<TIME.reconnect}))};
  if(room.stage==='lobby') return out;
  out.players=pair(room.players);
  out.start=room.start;
  if(room.stage==='play') {
    out.choice=room.moves[side];
    out.seq=room.order[side];
    out.deadline=room.start+TIME.pick;
    out.limit=out.deadline+TIME.grace;
  }
  const r=room.result;
  if(r) out.result={used:pair(r.used), kind:r.kind, hit:index(r.hit),leader:index(r.leader),
    winner:index(r.winner),previousLife:r.previousLife,next:out.players};
  if(room.stage==='end') {
    out.winner=index(room.winner);
    out.reason=room.reason;
  }
  return out;
}
const fail=message=>({error:message});
function act(room,id,request,now) {
  if(!room || now-room.updated>TIME.ttl) return fail('房间已过期，请重新创建');
  const {op,hero,move,round,match,seq}=request;
  advance(room,now);
  let side=room.seats.findIndex(p=>p && p.id===id);
  if(room.stage==='lobby' && side>=0) {
    const peer=room.seats[1-side];
    if(peer && now-peer.seen>TIME.reconnect) {
      room.seats=[room.seats[side],null];
      room.seats[0].ready=false;
      side=0;
    }
  }
  if(side<0 && op==='join') {
    if(room.stage!=='lobby' || room.seats[1]) return fail('房间已满或对局已开始');
    side=1;
    room.seats[1]=member(id,hero,now);
  }
  if(side<0)return fail('请重新加入房间');
  const me=room.seats[side], other=room.seats[1-side];
  room.updated=me.seen=now;
  if(op==='leave') {
    if(other && (room.stage==='play'||room.stage==='show')) {
      if(room.result?.winner>=0) finish(room,room.result.winner,room.result.kind);
      else finish(room,1-side,'left');
    }
    room.seats[side]=null;
    if(other)other.ready=false;
    if(room.stage==='lobby'&&side===0)room.seats.reverse();
    return {left:true};
  }
  if(room.stage==='lobby' || room.stage==='end') {
    if(op==='hero' && validHero(hero) && !me.ready) me.hero=hero;
    if(op==='ready' && match===room.match) {
      if(!other) return {...view(room,side,now),notice:'请先邀请一位好友'};
      me.ready=!!request.ready;
      if(me.ready && other.ready && now-other.seen<TIME.reconnect) begin(room,now);
    }
  } else if(room.stage==='play' && op==='move' && room.match===match && room.round===round
    && now>=room.start && Number.isSafeInteger(seq) && seq>room.order[side]) {
    const late=now>=room.start+TIME.pick;
    if((!late||room.moves[side]===null) && Duel.canUse(room.players[side],move)) {
      room.order[side]=seq;
      room.moves[side]=move;
      if(late && !room.moves.includes(null)) reveal(room,now);
    }
  }
  return view(room,side,now);
}
module.exports={TIME,create,act};
