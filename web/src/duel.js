// Simultaneous choices are resolved from one immutable snapshot of the round.
(function (root) {
  'use strict';
  const LIFE = 3;
  const STINGS = 2;
  const POISON = 2;
  const HOLES = 2;
  const GRIT = 2, KICK = 7, KICK_KO = .50, NEEDLE = 8;
  const heroes = {
    queen: {
      name: '蜂王', trait: '蜂刺', icon: 4,
      description: '开局有两次免费蜂刺。未被挡就返还次数；普通防御挡下会扣次数并累计反噬，累计两次中毒。洞吸收也扣次数，但不累计反噬。'
    },
    bear: {
      name: '熊战士', trait: '强攻', icon: 5,
      description: '同级攻击对撞时获胜，包括普攻对蜂刺。两只熊同级对撞依然抵消。'
    },
    mantis: {
      name: '螳螂战士', trait: '双镰', icon: 6, breakCost: 2,
      description: '开局 0 点能量，破防只耗 2 点。普攻被普通防御挡下时返还 1 能量；被洞吸收不返。'
    },
    hole: {
      name: '海洞', trait: '洞', icon: 8,
      description: 'F 破防耗 3 点能量。Q 洞：每局前两次免费，之后各消耗 1 点能量。洞吸收攻击并回能。破防和熊战士的普攻会触发反击，反击破防时额外获得 1 点能量，蜂刺不累计反噬。'
    },
    donkey: {
      name: '倔驴', trait: '倔驴翻盘', icon: 9,
      description: '同威力对撞吃亏。掉血攒犟劲，满 2 格可按 Q 免费踢一次；遇普攻或蜂刺有 50% 概率秒杀，否则反踢 1 血。'
    },
    medic: {
      name: '中医', trait: '以针代药', icon: 10,
      description: '按 Q 花 2 能量发回春针，满血亦可出招，不限次数，可抢断熊战士普攻和所有破防，截招返 1 能量。防御和洞仍能挡；命中扣对手 1 血，自己最多回到 3 血。'
    }
  };
  const moves = [
    { id: 'charge', name: '蓄能', cost: -1, power: 0, text: '获得 1 点能量。能量没有上限，被击中也能蓄能。' },
    { id: 'block', name: '防御', cost: 0, power: 0, text: '挡下普攻或蜂刺，可连续使用。' },
    { id: 'strike', name: '攻击', cost: 1, power: 1, text: '消耗 1 点能量，命中造成 1 点伤害。' },
    { id: 'break', name: '破防', cost: 3, power: 2, text: '击穿防御，压过普攻和蜂刺，造成 1 点伤害。' },
    { id: 'sting', name: '蜂刺', cost: 0, power: 1, text: heroes.queen.description },
    null, // Retired move ID 5; preserve hole (6) for replay compatibility.
    { id: 'hole', name: '洞', cost: 1, power: 0, text: heroes.hole.description },
    { id: 'kick', name: '回头一蹄', cost: 0, power: 1, text: heroes.donkey.description },
    { id: 'needle', name: '回春针', cost: 2, power: 1, text: heroes.medic.description }
  ];
  // Move IDs are stable in room messages and replays. The fourth button (F)
  // is a slot, not always move 3.
  const defaults=[0,1,2,3], hive=[...defaults,4], voidSkills=[...defaults,6], stubborn=[...defaults,KICK], clinic=[...defaults,NEEDLE];
  const skillsFor = p => p.hero==='hole' ? voidSkills :
    p.hero==='queen' ? hive : p.hero==='donkey' ? stubborn : p.hero==='medic' ? clinic : defaults;
  const start = (picks = ['queen', 'bear']) => picks.map(hero => ({
    hero, life: LIFE, energy: 0,
    stings: hero === 'queen' ? STINGS : 0, blocked: 0, holes: hero === 'hole' ? HOLES : 0,
    ...(hero==='donkey'?{grit:0,kickSpent:false}:{})
  }));
  // Only the energy price varies by hero. All breaks share the same priority.
  const costFor = (state, index) => index === 3
    ? heroes[state.hero]?.breakCost ?? moves[index].cost
    : index === 6 && state.holes > 0 ? 0 : moves[index].cost;
  const canUse = (state, index) => skillsFor(state).includes(index) &&
    state.life > 0 && state.energy >= costFor(state,index) &&
    (index !== 4 || state.stings > 0) &&
    (index !== KICK || (state.grit >= GRIT && !state.kickSpent));
  const atRisk = p => p.hero === 'queen' && p.blocked === POISON - 1;

  function resolve(players, choices, random=Math.random) {
    const used = players.map((p,i) => canUse(p, choices[i]) ? choices[i] : 0);
    const next = players.map((p,i) => {
      const after = { ...p, energy: p.energy - costFor(p,used[i]) };
      if (used[i] === 4) after.stings--;
      if (used[i] === 6 && p.holes > 0) after.holes--;
      if (used[i] === KICK) after.kickSpent=true;
      if (used[i] === 6 && [2,3,4,KICK,NEEDLE].includes(used[1-i])) after.energy+=costFor(p,6)+1;
      return after;
    });
    function finish(kind,leader,hit=-1,roll) {
      for(let i=0;i<2;i++)if(used[i]===4){
          if(!((kind==='block'||kind==='poison')&&leader===i)) next[i].stings++;
      }
      if(hit>=0&&players[hit].hero==='donkey') {
        next[hit].grit=Math.min(GRIT,(players[hit].grit||0)+players[hit].life-next[hit].life);
      }
      const winner=hit>=0&&next[hit].life===0?1-hit:-1;
      return {next,used,hit,leader,kind,winner,...(roll===undefined?{}:{roll})};
    }
    function landNeedle(caster,target) {
      next[target].life--;
      // Healing is a successful attack reward, never a pre-resolution revive.
      const healed=next[caster].life<LIFE;
      next[caster].life=Math.min(LIFE,next[caster].life+1);
      return {...finish('needle_hit',caster,target),...(healed?{healed:caster}:{})};
    }
    const kicker=used.indexOf(KICK);
    if(kicker>=0) {
      const defender=1-kicker, reply=used[defender];
      if(reply===KICK)return finish('clash',-1);
      if(reply===1||reply===6)return finish('block',kicker);
      if(reply===3){next[kicker].life--;return finish('break',defender,kicker);}
      // The kick's special counter covers ordinary strikes and stings only;
      // the needle wins an equal-power collision against the donkey.
      if(reply===NEEDLE)return landNeedle(defender,kicker);
      if(reply===0){next[defender].life--;return finish('hit',kicker,defender);}
      // Only legal strike/sting replies roll the once-per-match knockout.
      const roll=random();
      next[defender].life=roll<KICK_KO ? 0 : next[defender].life-1;
      return finish(roll<KICK_KO?'kick_ko':'kick_counter',kicker,defender,roll);
    }
    if(used[0]===6&&used[1]===6){
      return {next,used,hit:-1,leader:-1,kind:'clash',winner:-1};
    }
    const needle=used.indexOf(NEEDLE), other=1-needle;
    if(needle>=0 && (used[other]===3 || (used[other]===2 && players[other].hero==='bear'))) {
      next[needle].energy++;
      return {...landNeedle(needle,other),intercepted:true};
    }
    const [a,b] = used.map(id => moves[id].power);
    const [blueBear, redBear] = players.map(p => p.hero === 'bear');
    const [blueDonkey,redDonkey]=players.map(p=>p.hero==='donkey');
    const donkeyLoses=a>0&&a===b&&blueDonkey!==redDonkey;
    const advantage = a > 0 && a === b && blueBear !== redBear;
    const leader = donkeyLoses ? (blueDonkey?1:0) : advantage ? (blueBear ? 0 : 1) : a === b ? -1 : (a > b ? 0 : 1);
    let kind, hit = -1;
    if (leader === -1) {
      kind = a ? 'clash' : used.every(x => x === 0) ? 'charge' : used.every(x => x === 1) ? 'guard' : 'wait';
    } else if (used[1-leader] === 6 && (used[leader] === 3 || (players[leader].hero === 'bear' && used[leader] === 2))) {
      hit = leader;
      next[hit].life--;
      if (used[leader] === 3) next[1-leader].energy++;
      kind = 'counter';
    } else if (used[1-leader] === 6 || (used[1-leader] === 1 && moves[used[leader]].power === 1)) {
      if(players[leader].hero==='mantis' && used[leader]===2 && used[1-leader]===1)next[leader].energy++;
      kind = 'block';
      // A sting lost in a clash or to a stronger attack was not blocked.
      if (used[leader] === 4) {
        if (used[1-leader] !== 6 && ++next[leader].blocked === POISON) {
          kind = 'poison';
          hit = leader;
          next[hit].life = 0;
        }
      }
    } else {
      hit = 1-leader;
      if(used[leader]===NEEDLE)return landNeedle(leader,hit);
      next[hit].life--;
      kind = donkeyLoses ? 'donkey_loss' : advantage ? 'advantage' : used[leader] === 3 ? 'break' : 'hit';
    }
    return finish(kind,leader,hit);
  }

  // No access to the current pick. Public venom risk is a reason to defend more often.
  function cpu(players, past, random = Math.random) {
    const [other, self] = players;
    const last = past.slice(-4);
    const count = id => last.filter(move => move === id).length;
    const armed = other.energy > 0 || canUse(other,4);
    const punish = other.hero === 'bear' && other.energy > 0;
    const pressure = count(2) + count(4);
    const kickRisk=canUse(other,KICK);
    const weights = [
      4 + count(1) * 2 + (armed ? 0 : 1),
      kickRisk ? 7 + pressure : armed ? 2 + pressure + (atRisk(other) ? 4 : 0) : 0,
      (kickRisk?-2:4) + count(0) + (other.life === 1 ? 3 : 0) + (self.hero === 'bear' && armed ? 3 : 0),
      45,
      atRisk(self) ? (punish ? 1 : 2) : (punish ? 3 : 7) + count(0),
      0, // Retired move ID 5.
      (armed ? 6 : 1) + count(2)*2 + count(3) + count(4)*2,
      (armed ? 9 : 5) + pressure*3 + count(0) - count(1)*2,
      10 + count(0)*3 - count(1)*2 + (self.life===1?4:0)
    ].map((w,i) => canUse(self,i) ? Math.max(0,w) : 0);
    let n = random() * weights.reduce((a,b) => a + b, 0);
    for (let i=0; i<weights.length; i++) {
      n -= weights[i];
      if (n < 0) return i;
    }
    return 0;
  }
  const api = { LIFE, STINGS, POISON, HOLES, GRIT, KICK, KICK_KO, NEEDLE, heroes, moves, start, skillsFor, costFor, atRisk, canUse, resolve, cpu };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Duel = api;
})(typeof globalThis==='undefined'?this:globalThis);
