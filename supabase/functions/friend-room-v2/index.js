var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// web/src/duel.js
var require_duel = __commonJS({
  "web/src/duel.js"(exports, module) {
    (function(root) {
      "use strict";
      const LIFE = 3;
      const STINGS = 2;
      const POISON = 2;
      const HOLES = 2;
      const GRIT = 2, KICK = 7, KICK_KO = 0.5, NEEDLE = 8;
      const heroes = {
        queen: {
          name: "\u8702\u738B",
          trait: "\u8702\u523A",
          icon: 4,
          description: "\u5F00\u5C40\u6709\u4E24\u6B21\u514D\u8D39\u8702\u523A\u3002\u672A\u88AB\u6321\u5C31\u8FD4\u8FD8\u6B21\u6570\uFF1B\u666E\u901A\u9632\u5FA1\u6321\u4E0B\u4F1A\u6263\u6B21\u6570\u5E76\u7D2F\u8BA1\u53CD\u566C\uFF0C\u7D2F\u8BA1\u4E24\u6B21\u4E2D\u6BD2\u3002\u6D1E\u5438\u6536\u4E5F\u6263\u6B21\u6570\uFF0C\u4F46\u4E0D\u7D2F\u8BA1\u53CD\u566C\u3002"
        },
        bear: {
          name: "\u718A\u6218\u58EB",
          trait: "\u5F3A\u653B",
          icon: 5,
          description: "\u540C\u7EA7\u653B\u51FB\u5BF9\u649E\u65F6\u83B7\u80DC\uFF0C\u5305\u62EC\u666E\u653B\u5BF9\u8702\u523A\u3002\u4E24\u53EA\u718A\u540C\u7EA7\u5BF9\u649E\u4F9D\u7136\u62B5\u6D88\u3002"
        },
        mantis: {
          name: "\u87B3\u8782\u6218\u58EB",
          trait: "\u53CC\u9570",
          icon: 6,
          breakCost: 2,
          description: "\u5F00\u5C40 0 \u70B9\u80FD\u91CF\uFF0C\u7834\u9632\u53EA\u8017 2 \u70B9\u3002\u666E\u653B\u88AB\u666E\u901A\u9632\u5FA1\u6321\u4E0B\u65F6\u8FD4\u8FD8 1 \u80FD\u91CF\uFF1B\u88AB\u6D1E\u5438\u6536\u4E0D\u8FD4\u3002"
        },
        hole: {
          name: "\u6D77\u6D1E",
          trait: "\u6D1E",
          icon: 8,
          description: "F \u7834\u9632\u8017 3 \u70B9\u80FD\u91CF\u3002Q \u6D1E\uFF1A\u6BCF\u5C40\u524D\u4E24\u6B21\u514D\u8D39\uFF0C\u4E4B\u540E\u5404\u6D88\u8017 1 \u70B9\u80FD\u91CF\u3002\u6D1E\u5438\u6536\u653B\u51FB\u5E76\u56DE\u80FD\u3002\u7834\u9632\u548C\u718A\u6218\u58EB\u7684\u666E\u653B\u4F1A\u89E6\u53D1\u53CD\u51FB\uFF0C\u53CD\u51FB\u7834\u9632\u65F6\u989D\u5916\u83B7\u5F97 1 \u70B9\u80FD\u91CF\uFF0C\u8702\u523A\u4E0D\u7D2F\u8BA1\u53CD\u566C\u3002"
        },
        donkey: {
          name: "\u5014\u9A74",
          trait: "\u5014\u9A74\u7FFB\u76D8",
          icon: 9,
          description: "\u540C\u5A01\u529B\u5BF9\u649E\u5403\u4E8F\u3002\u6389\u8840\u6512\u729F\u52B2\uFF0C\u6EE1 2 \u683C\u53EF\u6309 Q \u514D\u8D39\u8E22\u4E00\u6B21\uFF1B\u9047\u666E\u653B\u6216\u8702\u523A\u6709 50% \u6982\u7387\u79D2\u6740\uFF0C\u5426\u5219\u53CD\u8E22 1 \u8840\u3002"
        },
        medic: {
          name: "\u4E2D\u533B",
          trait: "\u4EE5\u9488\u4EE3\u836F",
          icon: 10,
          description: "\u6309 Q \u82B1 2 \u80FD\u91CF\u53D1\u56DE\u6625\u9488\uFF0C\u6EE1\u8840\u4EA6\u53EF\u51FA\u62DB\uFF0C\u4E0D\u9650\u6B21\u6570\uFF0C\u53EF\u62A2\u65AD\u718A\u6218\u58EB\u666E\u653B\u548C\u6240\u6709\u7834\u9632\uFF0C\u622A\u62DB\u8FD4 1 \u80FD\u91CF\u3002\u9632\u5FA1\u548C\u6D1E\u4ECD\u80FD\u6321\uFF1B\u547D\u4E2D\u6263\u5BF9\u624B 1 \u8840\uFF0C\u81EA\u5DF1\u6700\u591A\u56DE\u5230 3 \u8840\u3002"
        }
      };
      const moves = [
        { id: "charge", name: "\u84C4\u80FD", cost: -1, power: 0, text: "\u83B7\u5F97 1 \u70B9\u80FD\u91CF\u3002\u80FD\u91CF\u6CA1\u6709\u4E0A\u9650\uFF0C\u88AB\u51FB\u4E2D\u4E5F\u80FD\u84C4\u80FD\u3002" },
        { id: "block", name: "\u9632\u5FA1", cost: 0, power: 0, text: "\u6321\u4E0B\u666E\u653B\u6216\u8702\u523A\uFF0C\u53EF\u8FDE\u7EED\u4F7F\u7528\u3002" },
        { id: "strike", name: "\u653B\u51FB", cost: 1, power: 1, text: "\u6D88\u8017 1 \u70B9\u80FD\u91CF\uFF0C\u547D\u4E2D\u9020\u6210 1 \u70B9\u4F24\u5BB3\u3002" },
        { id: "break", name: "\u7834\u9632", cost: 3, power: 2, text: "\u51FB\u7A7F\u9632\u5FA1\uFF0C\u538B\u8FC7\u666E\u653B\u548C\u8702\u523A\uFF0C\u9020\u6210 1 \u70B9\u4F24\u5BB3\u3002" },
        { id: "sting", name: "\u8702\u523A", cost: 0, power: 1, text: heroes.queen.description },
        null,
        // Retired move ID 5; preserve hole (6) for replay compatibility.
        { id: "hole", name: "\u6D1E", cost: 1, power: 0, text: heroes.hole.description },
        { id: "kick", name: "\u56DE\u5934\u4E00\u8E44", cost: 0, power: 1, text: heroes.donkey.description },
        { id: "needle", name: "\u56DE\u6625\u9488", cost: 2, power: 1, text: heroes.medic.description }
      ];
      const defaults = [0, 1, 2, 3], hive = [...defaults, 4], voidSkills = [...defaults, 6], stubborn = [...defaults, KICK], clinic = [...defaults, NEEDLE];
      const skillsFor = (p) => p.hero === "hole" ? voidSkills : p.hero === "queen" ? hive : p.hero === "donkey" ? stubborn : p.hero === "medic" ? clinic : defaults;
      const start = (picks = ["queen", "bear"]) => picks.map((hero) => ({
        hero,
        life: LIFE,
        energy: 0,
        stings: hero === "queen" ? STINGS : 0,
        blocked: 0,
        holes: hero === "hole" ? HOLES : 0,
        ...hero === "donkey" ? { grit: 0, kickSpent: false } : {}
      }));
      const costFor = (state, index) => index === 3 ? heroes[state.hero]?.breakCost ?? moves[index].cost : index === 6 && state.holes > 0 ? 0 : moves[index].cost;
      const canUse = (state, index) => skillsFor(state).includes(index) && state.life > 0 && state.energy >= costFor(state, index) && (index !== 4 || state.stings > 0) && (index !== KICK || state.grit >= GRIT && !state.kickSpent);
      const atRisk = (p) => p.hero === "queen" && p.blocked === POISON - 1;
      function resolve(players, choices, random = Math.random) {
        const used = players.map((p, i) => canUse(p, choices[i]) ? choices[i] : 0);
        const next = players.map((p, i) => {
          const after = { ...p, energy: p.energy - costFor(p, used[i]) };
          if (used[i] === 4) after.stings--;
          if (used[i] === 6 && p.holes > 0) after.holes--;
          if (used[i] === KICK) after.kickSpent = true;
          if (used[i] === 6 && [2, 3, 4, KICK, NEEDLE].includes(used[1 - i])) after.energy += costFor(p, 6) + 1;
          return after;
        });
        function finish(kind2, leader2, hit2 = -1, roll) {
          for (let i = 0; i < 2; i++) if (used[i] === 4) {
            if (!((kind2 === "block" || kind2 === "poison") && leader2 === i)) next[i].stings++;
          }
          if (hit2 >= 0 && players[hit2].hero === "donkey") {
            next[hit2].grit = Math.min(GRIT, (players[hit2].grit || 0) + players[hit2].life - next[hit2].life);
          }
          const winner = hit2 >= 0 && next[hit2].life === 0 ? 1 - hit2 : -1;
          return { next, used, hit: hit2, leader: leader2, kind: kind2, winner, ...roll === void 0 ? {} : { roll } };
        }
        function landNeedle(caster, target) {
          next[target].life--;
          const healed = next[caster].life < LIFE;
          next[caster].life = Math.min(LIFE, next[caster].life + 1);
          return { ...finish("needle_hit", caster, target), ...healed ? { healed: caster } : {} };
        }
        const kicker = used.indexOf(KICK);
        if (kicker >= 0) {
          const defender = 1 - kicker, reply = used[defender];
          if (reply === KICK) return finish("clash", -1);
          if (reply === 1 || reply === 6) return finish("block", kicker);
          if (reply === 3) {
            next[kicker].life--;
            return finish("break", defender, kicker);
          }
          if (reply === NEEDLE) return landNeedle(defender, kicker);
          if (reply === 0) {
            next[defender].life--;
            return finish("hit", kicker, defender);
          }
          const roll = random();
          next[defender].life = roll < KICK_KO ? 0 : next[defender].life - 1;
          return finish(roll < KICK_KO ? "kick_ko" : "kick_counter", kicker, defender, roll);
        }
        if (used[0] === 6 && used[1] === 6) {
          return { next, used, hit: -1, leader: -1, kind: "clash", winner: -1 };
        }
        const needle = used.indexOf(NEEDLE), other = 1 - needle;
        if (needle >= 0 && (used[other] === 3 || used[other] === 2 && players[other].hero === "bear")) {
          next[needle].energy++;
          return { ...landNeedle(needle, other), intercepted: true };
        }
        const [a, b] = used.map((id) => moves[id].power);
        const [blueBear, redBear] = players.map((p) => p.hero === "bear");
        const [blueDonkey, redDonkey] = players.map((p) => p.hero === "donkey");
        const donkeyLoses = a > 0 && a === b && blueDonkey !== redDonkey;
        const advantage = a > 0 && a === b && blueBear !== redBear;
        const leader = donkeyLoses ? blueDonkey ? 1 : 0 : advantage ? blueBear ? 0 : 1 : a === b ? -1 : a > b ? 0 : 1;
        let kind, hit = -1;
        if (leader === -1) {
          kind = a ? "clash" : used.every((x) => x === 0) ? "charge" : used.every((x) => x === 1) ? "guard" : "wait";
        } else if (used[1 - leader] === 6 && (used[leader] === 3 || players[leader].hero === "bear" && used[leader] === 2)) {
          hit = leader;
          next[hit].life--;
          if (used[leader] === 3) next[1 - leader].energy++;
          kind = "counter";
        } else if (used[1 - leader] === 6 || used[1 - leader] === 1 && moves[used[leader]].power === 1) {
          if (players[leader].hero === "mantis" && used[leader] === 2 && used[1 - leader] === 1) next[leader].energy++;
          kind = "block";
          if (used[leader] === 4) {
            if (used[1 - leader] !== 6 && ++next[leader].blocked === POISON) {
              kind = "poison";
              hit = leader;
              next[hit].life = 0;
            }
          }
        } else {
          hit = 1 - leader;
          if (used[leader] === NEEDLE) return landNeedle(leader, hit);
          next[hit].life--;
          kind = donkeyLoses ? "donkey_loss" : advantage ? "advantage" : used[leader] === 3 ? "break" : "hit";
        }
        return finish(kind, leader, hit);
      }
      function cpu(players, past, random = Math.random) {
        const [other, self] = players;
        const last = past.slice(-4);
        const count = (id) => last.filter((move) => move === id).length;
        const armed = other.energy > 0 || canUse(other, 4);
        const punish = other.hero === "bear" && other.energy > 0;
        const pressure = count(2) + count(4);
        const kickRisk = canUse(other, KICK);
        const weights = [
          4 + count(1) * 2 + (armed ? 0 : 1),
          kickRisk ? 7 + pressure : armed ? 2 + pressure + (atRisk(other) ? 4 : 0) : 0,
          (kickRisk ? -2 : 4) + count(0) + (other.life === 1 ? 3 : 0) + (self.hero === "bear" && armed ? 3 : 0),
          45,
          atRisk(self) ? punish ? 1 : 2 : (punish ? 3 : 7) + count(0),
          0,
          // Retired move ID 5.
          (armed ? 6 : 1) + count(2) * 2 + count(3) + count(4) * 2,
          (armed ? 9 : 5) + pressure * 3 + count(0) - count(1) * 2,
          10 + count(0) * 3 - count(1) * 2 + (self.life === 1 ? 4 : 0)
        ].map((w, i) => canUse(self, i) ? Math.max(0, w) : 0);
        let n = random() * weights.reduce((a, b) => a + b, 0);
        for (let i = 0; i < weights.length; i++) {
          n -= weights[i];
          if (n < 0) return i;
        }
        return 0;
      }
      const api = { LIFE, STINGS, POISON, HOLES, GRIT, KICK, KICK_KO, NEEDLE, heroes, moves, start, skillsFor, costFor, atRisk, canUse, resolve, cpu };
      if (typeof module !== "undefined") module.exports = api;
      else root.Duel = api;
    })(typeof globalThis === "undefined" ? exports : globalThis);
  }
});

// web/src/room.js
var require_room = __commonJS({
  "web/src/room.js"(exports, module) {
    "use strict";
    var Duel = require_duel();
    var TIME = { lead: 3e3, pick: 3e3, grace: 3e3, show: 1100, reconnect: 15e3, ttl: 30 * 60 * 1e3 };
    var validHero = (id) => typeof id === "string" && Object.prototype.hasOwnProperty.call(Duel.heroes, id);
    var member = (id, hero, now) => ({ id, hero: validHero(hero) ? hero : "queen", seen: now, ready: false });
    function create(code, id, hero, now) {
      return { code, seats: [member(id, hero, now), null], stage: "lobby", match: 0, round: 0, updated: now };
    }
    function begin(room, now) {
      room.match++;
      room.round = 1;
      room.players = Duel.start(room.seats.map((p) => p.hero));
      room.moves = [null, null];
      room.order = [0, 0];
      room.stage = "play";
      room.start = now + TIME.lead;
      room.result = null;
      room.winner = -1;
      room.reason = "";
      for (const p of room.seats) p.ready = false;
    }
    function finish(room, winner, reason) {
      room.stage = "end";
      room.reason = reason;
      room.winner = winner;
      room.moves = [null, null];
    }
    function reveal(room, at) {
      room.result = Duel.resolve(room.players, room.moves);
      if (room.result.kind === "poison") room.result.previousLife = room.players[room.result.hit].life;
      room.players = room.result.next;
      room.stage = "show";
      room.start = at;
    }
    function advance(room, now) {
      while (room.stage === "play" || room.stage === "show") {
        const [a, b] = room.seats.map((p) => p.seen + TIME.reconnect);
        const expiry = Math.min(a, b);
        const until = Math.min(expiry, now);
        if (room.stage === "show") {
          if (now < room.start + TIME.show) return;
          if (room.result.winner >= 0) return finish(room, room.result.winner, room.result.kind);
          if (until < room.start + TIME.show) return finish(room, a < b ? 1 : 0, "offline");
          room.round++;
          room.start += TIME.show;
          room.moves = [null, null];
          room.order = [0, 0];
          room.stage = "play";
          room.result = null;
        } else {
          const end = room.start + TIME.pick + (room.moves.includes(null) ? TIME.grace : 0);
          if (until < end) {
            if (now >= expiry) finish(room, a < b ? 1 : 0, "offline");
            return;
          }
          reveal(room, end);
        }
      }
    }
    function view(room, side, now) {
      const pair = (list) => side ? [list[1], list[0]] : list;
      const index = (i) => i < 0 || !side ? i : 1 - i;
      const out = {
        code: room.code,
        now,
        stage: room.stage,
        match: room.match,
        round: room.round,
        seats: pair(room.seats).map((p) => p && { hero: p.hero, ready: p.ready, online: now - p.seen < TIME.reconnect })
      };
      if (room.stage === "lobby") return out;
      out.players = pair(room.players);
      out.start = room.start;
      if (room.stage === "play") {
        out.choice = room.moves[side];
        out.seq = room.order[side];
        out.deadline = room.start + TIME.pick;
        out.limit = out.deadline + TIME.grace;
      }
      const r = room.result;
      if (r) out.result = {
        used: pair(r.used),
        kind: r.kind,
        hit: index(r.hit),
        leader: index(r.leader),
        winner: index(r.winner),
        previousLife: r.previousLife,
        next: out.players
      };
      if (room.stage === "end") {
        out.winner = index(room.winner);
        out.reason = room.reason;
      }
      return out;
    }
    var fail = (message) => ({ error: message });
    function act(room, id, request, now) {
      if (!room || now - room.updated > TIME.ttl) return fail("\u623F\u95F4\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u521B\u5EFA");
      const { op, hero, move, round, match, seq } = request;
      advance(room, now);
      let side = room.seats.findIndex((p) => p && p.id === id);
      if (room.stage === "lobby" && side >= 0) {
        const peer = room.seats[1 - side];
        if (peer && now - peer.seen > TIME.reconnect) {
          room.seats = [room.seats[side], null];
          room.seats[0].ready = false;
          side = 0;
        }
      }
      if (side < 0 && op === "join") {
        if (room.stage !== "lobby" || room.seats[1]) return fail("\u623F\u95F4\u5DF2\u6EE1\u6216\u5BF9\u5C40\u5DF2\u5F00\u59CB");
        side = 1;
        room.seats[1] = member(id, hero, now);
      }
      if (side < 0) return fail("\u8BF7\u91CD\u65B0\u52A0\u5165\u623F\u95F4");
      const me = room.seats[side], other = room.seats[1 - side];
      room.updated = me.seen = now;
      if (op === "leave") {
        if (other && (room.stage === "play" || room.stage === "show")) {
          if (room.result?.winner >= 0) finish(room, room.result.winner, room.result.kind);
          else finish(room, 1 - side, "left");
        }
        room.seats[side] = null;
        if (other) other.ready = false;
        if (room.stage === "lobby" && side === 0) room.seats.reverse();
        return { left: true };
      }
      if (room.stage === "lobby" || room.stage === "end") {
        if (op === "hero" && validHero(hero) && !me.ready) me.hero = hero;
        if (op === "ready" && match === room.match) {
          if (!other) return { ...view(room, side, now), notice: "\u8BF7\u5148\u9080\u8BF7\u4E00\u4F4D\u597D\u53CB" };
          me.ready = !!request.ready;
          if (me.ready && other.ready && now - other.seen < TIME.reconnect) begin(room, now);
        }
      } else if (room.stage === "play" && op === "move" && room.match === match && room.round === round && now >= room.start && Number.isSafeInteger(seq) && seq > room.order[side]) {
        const late = now >= room.start + TIME.pick;
        if ((!late || room.moves[side] === null) && Duel.canUse(room.players[side], move)) {
          room.order[side] = seq;
          room.moves[side] = move;
          if (late && !room.moves.includes(null)) reveal(room, now);
        }
      }
      return view(room, side, now);
    }
    module.exports = { TIME, create, act };
  }
});

// web/src/cloud-room.js
var require_cloud_room = __commonJS({
  "web/src/cloud-room.js"(exports, module) {
    "use strict";
    var rooms = require_room();
    var commands = /* @__PURE__ */ new Set(["create", "join", "state", "leave", "hero", "ready", "move"]);
    var key = (code) => "dumbclap01" + code;
    var expired = () => ({ error: "\u623F\u95F4\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u521B\u5EFA" });
    var hex = (bytes) => Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
    async function member(code, id) {
      const data = new TextEncoder().encode(code + ":" + id);
      return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", data)));
    }
    function revision() {
      return hex(crypto.getRandomValues(new Uint8Array(12)));
    }
    function nextCode() {
      const n = crypto.getRandomValues(new Uint32Array(1))[0];
      return String(1e5 + n % 9e5);
    }
    var record = (room) => ({ revision: revision(), expires_at: room.updated + rooms.TIME.ttl, state: room });
    async function handle(table, input, clock = Date.now, generate = nextCode) {
      if (!input || typeof input.id !== "string" || !/^[a-f0-9]{32}$/.test(input.id) || !commands.has(input.op))
        return { error: "\u65E0\u6548\u7684\u623F\u95F4\u8BF7\u6C42" };
      const { op, hero, move, round, match, seq, ready } = input;
      if (op !== "create" && (typeof input.code !== "string" || !/^[1-9]\d{5}$/.test(input.code))) return expired();
      async function read(_id2) {
        const { data, error } = await table.select("revision,expires_at,state").eq("id", _id2).maybeSingle();
        if (error) throw error;
        return data;
      }
      if (op === "create") {
        const cleanup = await table.delete().lt("expires_at", clock());
        if (cleanup.error) throw cleanup.error;
        for (let attempt = 0; attempt < 5; attempt++) {
          const code2 = generate(), _id2 = key(code2), id2 = await member(code2, input.id), now = clock();
          const room = rooms.create(code2, id2, hero, now);
          room.roster = 6;
          const inserted = await table.insert({ id: _id2, ...record(room) });
          if (inserted.error) {
            if (inserted.error.code === "23505") continue;
            throw inserted.error;
          }
          return rooms.act(room, id2, { op }, now);
        }
        return { error: "\u6682\u65F6\u6CA1\u6709\u53EF\u7528\u623F\u53F7\uFF0C\u8BF7\u91CD\u8BD5" };
      }
      const code = input.code, _id = key(code), id = await member(code, input.id);
      for (let attempt = 0; attempt < 6; attempt++) {
        const stored = await read(_id);
        if (!stored || stored.expires_at < clock()) return expired();
        const room = typeof stored.state === "string" ? JSON.parse(stored.state) : stored.state;
        const now = Math.max(clock(), room.updated);
        const player = room.seats.find((p) => p?.id === id);
        const seen = player?.seen, updated = room.updated;
        const result = rooms.act(room, id, { op, hero, move, round, match, seq, ready: ready === true }, now);
        if (result.error) return result;
        if (op === "state" && player && now - seen < 1600) {
          player.seen = seen;
          room.updated = updated;
          if (JSON.stringify(room) === JSON.stringify(stored.state)) return result;
          player.seen = room.updated = now;
        }
        if (room.seats.every((p) => !p)) {
          const deleted = await table.delete().eq("id", _id).eq("revision", stored.revision).select("id");
          if (deleted.error) throw deleted.error;
          if (deleted.data.length === 1) return result;
        } else {
          const saved = await table.update(record(room)).eq("id", _id).eq("revision", stored.revision).select("id");
          if (saved.error) throw saved.error;
          if (saved.data.length === 1) return result;
        }
      }
      throw Error("room write conflict");
    }
    module.exports = { handle };
  }
});

// supabase/friend-room-v2.js
var import_cloud_room = __toESM(require_cloud_room());
import { createClient } from "npm:@supabase/supabase-js@2";
var headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8"
};
var json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return json({ error: "\u4EC5\u652F\u6301 POST \u8BF7\u6C42" }, 405);
  try {
    const input = await request.json();
    const client = createClient(
      Deno.env.get("SUPABASE_URL"),
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
      { auth: { persistSession: false } }
    );
    const result = await import_cloud_room.default.handle(client.from("dumb_clap_rooms_v2"), input);
    return json(result);
  } catch (error) {
    console.error("friend-room-v2", error);
    return json({ error: "\u4E91\u7AEF\u623F\u95F4\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5" }, 500);
  }
});
