'use strict';
const crypto=require('node:crypto');
const rooms=require('./generated/room');
const commands=new Set(['create','join','state','leave','hero','ready','move']);
const nextCode=()=>String(crypto.randomInt(100000,1000000));
// An OpenID is never stored or sent to another player. Seats are scoped to the room.
const member=(code,openid)=>crypto.createHash('sha256').update(code+':'+openid).digest('hex');
const key=code=>'dumbclap01'+code;
const record=room=>({
  revision:crypto.randomBytes(12).toString('hex'),
  expiresAt:room.updated+rooms.TIME.ttl,
  state:JSON.stringify(room)
});
const expired=()=>({error:'房间已过期，请重新创建'});
async function handle(db,openid,input,clock=Date.now,generate=nextCode){
  if(!openid||!commands.has(input?.op))return {error:'无效的房间请求'};
  const {op,code,hero,move,round,match,seq,ready}=input;
  if(op!=='create' && (typeof code!=='string'||!/^[1-9]\d{5}$/.test(code)))return expired();
  // Keep older clients on their own roster until both friends update.
  const roster=input.roster===5?5:input.roster===4?4:3;
  const mismatch=()=>({error:'双方版本不同，请重新打开同一版小游戏再建房'});
  if((roster===3&&hero==='aobing')||(roster<5&&hero==='hole'))return mismatch();
  const table=db.collection('dumb_clap_rooms');
  const read=async _id=>{
    const query=table.where({_id});
    try {
      const {data}=await query.limit(1).get();
      if(!Array.isArray(data))throw Error('invalid room query result');
      return data[0];
    } catch(error) {
      // Some PG Document SDK versions reject a query with no matches.
      // Confirm absence independently. A failed read of a live room must
      // remain retryable, especially during a match.
      if((await query.count()).total===0)return undefined;
      throw error;
    }
  };
  if(op==='create'){
    // Only this game's expired documents in its dedicated, server-only collection.
    await table.where({expiresAt:db.command.lt(clock())}).remove();
    for(let attempt=0;attempt<5;attempt++){
      const number=generate(),_id=key(number),id=member(number,openid),now=clock();
      const room=rooms.create(number,id,hero,now);
      room.roster=roster;
      try {
        await table.add({data:{_id,...record(room)}});
      } catch(error) {
        if(await read(_id))continue; // Collision. Never overwrite another room.
        throw error;
      }
      return rooms.act(room,id,{op},now);
    }
    return {error:'暂时没有可用房号，请重试'};
  }
  const _id=key(code),id=member(code,openid);
  // Both phones can arrive together. Commit only if we still own the revision
  // we read. A losing writer replays the command on the latest server state.
  for(let attempt=0;attempt<6;attempt++){
    const stored=await read(_id);
    if(!stored || stored.expiresAt<clock())return expired();
    const room=JSON.parse(stored.state);
    if((room.roster||3)!==roster && op!=='leave')return mismatch();
    const now=Math.max(clock(),room.updated);
    const player=room.seats.find(p=>p?.id===id);
    const seen=player?.seen,updated=room.updated;
    const result=rooms.act(room,id,{op,hero,move,round,match,seq,ready:ready===true},now);
    if(result.error)return result;
    // Read-only polls between heartbeats still advance any elapsed turn timers.
    if(op==='state' && player && now-seen<1600){
      player.seen=seen;
      room.updated=updated;
      if(JSON.stringify(room)===stored.state)return result;
      player.seen=room.updated=now;
    }
    const where=table.where({_id,revision:stored.revision});
    if(room.seats.every(p=>!p)){
      if((await where.remove()).stats.removed===1)return result;
    } else if((await where.update({data:record(room)})).stats.updated===1)return result;
  }
  throw Error('room write conflict');
}
module.exports={handle};
