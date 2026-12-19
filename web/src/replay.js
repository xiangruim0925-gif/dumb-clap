(function (root) {
  'use strict';
  const Duel = typeof module !== 'undefined' ? require('./duel') : root.Duel;

  const create = heroes => ({ version: 1, heroes: [...heroes], rounds: [] });

  function append(recording, choices, roll) {
    recording.rounds.push({ choices: [...choices], ...(Number.isFinite(roll)&&roll>=0&&roll<1?{roll}:{}) });
  }

  function frames(recording) {
    let players = Duel.start(recording.heroes);
    return recording.rounds.map(round => {
      const before = round.before || players;
      // An old recording cannot contain a kick; missing rolls never reroll.
      const result = Duel.resolve(before, round.choices,()=>round.roll??.999999);
      players = result.next;
      return { before, result, after: players };
    });
  }

  // Each room response is in the current player's perspective. A reconnect can
  // skip a reveal. Anchor the next available segment to a public board snapshot.
  function capture(rec,room) {
    const last=rec.rounds[rec.rounds.length-1];
    const previous=last?.number||rec.rounds.length;
    if (room.round<=previous) return false;
    const gap=room.round>previous+1;
    if (!room.result) {
      if (gap) rec.anchor={number:room.round,players:room.players};
      return false;
    }
    if (gap && rec.anchor?.number!==room.round) return false;
    append(rec,room.result.used,room.result.roll);
    const entry=rec.rounds[rec.rounds.length-1];
    entry.number=room.round;
    if (gap) entry.before=rec.anchor.players;
    delete rec.anchor;
    return true;
  }

  // A single monotonic playhead drives all clients. Advance through every
  // crossed cue even on a slow frame at 2x. Seeking never mutates the match.
  function player(recording, pace, now, audio, won) {
    const timeline = frames(recording);
    const length = timeline.length;
    if (!length) return null;
    const duration = 3 * pace;
    const times = [0, pace, 2 * pace, 2.39 * pace];
    let time = 0, last = now, event = 0;
    const p = { length, index: 0, speed: 1, playing: true, ended: false };
    function sample() {
      p.index = Math.min(length-1, Math.floor(time/duration));
      const elapsed = time - p.index * duration;
      const frame = timeline[p.index], result = frame.result;
      const show = elapsed >= 2 * pace;
      p.progress = show ? (elapsed-2*pace)/pace : (elapsed%pace)/pace;
      p.time = time;
      p.view = {
        players: show ? frame.after : frame.before, round: recording.rounds[p.index].number || p.index + 1,
        stage: show ? 'show' : 'play', start: p.index * duration,
        deadline: p.index * duration + 2 * pace,
        result: show ? {...result, previousLife: frame.before[result.hit]?.life} : null
      };
    }
    function tick(at) {
      const delta = Math.max(0,at-last);
      last = at;
      if (!p.playing) return;
      if (delta > Math.max(1200,pace)) { p.playing=false; return; }
      time = Math.min(duration*length,time + delta*p.speed);
      while (event < length*4) {
        const i = Math.floor(event/4), phase = event%4;
        if (i*duration + times[phase] > time) break;
        const r = timeline[i].result;
        if (phase < 2) audio('cue',phase === 1);
        if (phase === 2) audio('launch',r.used.includes(4),
          r.used.some((move,j)=>move===3 && timeline[i].before[j].hero==='mantis'),r.used.includes(5));
        if (phase === 3) audio('impact',r.kind);
        event++;
      }
      if (time === duration*length) {
        p.playing = false;
        p.ended = true;
        if(!recording.incomplete)audio('finish',won);
      }
      sample();
    }
    function seek(index) {
      index = Math.max(0,Math.min(length-1,Math.round(index)));
      time = index*duration;
      event = index*4;
      p.ended = p.playing = false;
      sample();
    }
    function toggle(at) {
      if (p.playing) { tick(at); p.playing=false; return; }
      if (p.ended) seek(0);
      p.playing = true;
      last = at;
      tick(at);
    }
    function speed(value,at) {
      if (![.5,1,2].includes(value)) return;
      tick(at);
      p.speed=value;
    }
    p.seek=seek; p.tick=tick; p.toggle=toggle; p.setSpeed=speed;
    tick(now);
    return p;
  }

  const api = { create, append, frames, capture, player };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Replay = api;
})(typeof globalThis==='undefined'?this:globalThis);
