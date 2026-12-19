'use strict';
const rooms=require('./room');
const commands=new Set(['create','join','state','leave','hero','ready','move']);
const key=code=>'dumbclap01'+code;
const expired=()=>({error:'房间已过期，请重新创建'});
const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
async function member(code,id) {
  const data=new TextEncoder().encode(code+':'+id);
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',data)));
}
function revision() {
  return hex(crypto.getRandomValues(new Uint8Array(12)));
}
function nextCode() {
  const n=crypto.getRandomValues(new Uint32Array(1))[0];
  return String(100000+n%900000);
}
const record=room=>({revision:revision(),expires_at:room.updated+rooms.TIME.ttl,state:room});

async function handle(table,input,clock=Date.now,generate=nextCode) {
  if(!input || typeof input.id!=='string'||!/^[a-f0-9]{32}$/.test(input.id)||!commands.has(input.op))
    return {error:'无效的房间请求'};
  const {op,hero,move,round,match,seq,ready}=input;
  if(op!=='create' && (typeof input.code!=='string'||!/^[1-9]\d{5}$/.test(input.code)))return expired();
  async function read(_id) {
    const {data,error}=await table.select('revision,expires_at,state').eq('id',_id).maybeSingle();
    if(error)throw error;
    return data;
  }
  if(op==='create') {
    const cleanup=await table.delete().lt('expires_at',clock());
    if(cleanup.error)throw cleanup.error;
    for(let attempt=0;attempt<5;attempt++) {
      const code=generate(),_id=key(code),id=await member(code,input.id),now=clock();
      const room=rooms.create(code,id,hero,now);
      room.roster=5;
      const inserted=await table.insert({id:_id,...record(room)});
      if(inserted.error) {
        if(inserted.error.code==='23505')continue;
        throw inserted.error;
      }
      return rooms.act(room,id,{op},now);
    }
    return {error:'暂时没有可用房号，请重试'};
  }
  const code=input.code,_id=key(code),id=await member(code,input.id);
  for(let attempt=0;attempt<6;attempt++) {
    const stored=await read(_id);
    if(!stored || stored.expires_at<clock())return expired();
    const room=typeof stored.state==='string'?JSON.parse(stored.state):stored.state;
    const now=Math.max(clock(),room.updated);
    const player=room.seats.find(p=>p?.id===id);
    const seen=player?.seen,updated=room.updated;
    const result=rooms.act(room,id,{op,hero,move,round,match,seq,ready:ready===true},now);
    if(result.error)return result;
    if(op==='state' && player && now-seen<1600) {
      player.seen=seen;
      room.updated=updated;
      if(JSON.stringify(room)===JSON.stringify(stored.state))return result;
      player.seen=room.updated=now;
    }
    if(room.seats.every(p=>!p)) {
      const deleted=await table.delete().eq('id',_id).eq('revision',stored.revision).select('id');
      if(deleted.error)throw deleted.error;
      if(deleted.data.length===1)return result;
    } else {
      const saved=await table.update(record(room)).eq('id',_id).eq('revision',stored.revision).select('id');
      if(saved.error)throw saved.error;
      if(saved.data.length===1)return result;
    }
  }
  throw Error('room write conflict');
}
module.exports={handle};
