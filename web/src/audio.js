// The contrast between the two short claps and the bass hit marks the reveal.
class AudioKit {
  constructor(prefs, createContext) {
    this.prefs = prefs;
    this.createContext = createContext;
  }
  unlock() {
    try {
      if (!this.ctx) {
        this.ctx = this.createContext ? this.createContext() : new AudioContext({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        const comp = this.ctx.createDynamicsCompressor();
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
        this.volume();
        this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume()?.catch?.(() => {});
    } catch { this.ctx = this.master = null; }
  }
  volume() {
    if (!this.master) return;
    const level=this.prefs.mute ? 0 : this.prefs.volume / 100;
    if(this.master.gain.setTargetAtTime) this.master.gain.setTargetAtTime(level,this.ctx.currentTime,.008);
    else this.master.gain.value=level;
  }
  envelope(node, when, length, peak, attack) {
    const gate = this.ctx.createGain();
    gate.gain.setValueAtTime(.0001, when);
    gate.gain.linearRampToValueAtTime(peak, when + attack);
    gate.gain.exponentialRampToValueAtTime(.0001, when + length);
    node.connect(gate);
    gate.connect(this.master);
  }
  tone(hz, endHz, length, peak, delay = 0, type = 'sine') {
    if (!this.ctx || this.prefs.mute) return;
    const when = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, when);
    osc.frequency.exponentialRampToValueAtTime(endHz, when + length * .78);
    this.envelope(osc, when, length, peak, .004);
    osc.start(when);
    osc.stop(when + length);
  }
  burst(hz, endHz, length, peak, delay = 0, attack = .001) {
    if (!this.ctx || this.prefs.mute) return;
    const when = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(hz, when);
    filter.frequency.exponentialRampToValueAtTime(endHz, when + length);
    filter.Q.value = .85;
    this.envelope(filter, when, length, peak, attack);
    source.connect(filter);
    source.start(when, Math.random() * .25, length);
  }
  click() {
    this.tone(780, 510, .075, .16);
    this.tone(1170, 890, .055, .08, .024);
  }
  cue(second) {
    if (this.prefs.cue === 'none') return;
    if (this.prefs.cue === 'bell') {
      const pitch = second ? 830.61 : 622.25;
      for (const [overtone, level] of [[1,.34], [2.06,.11], [3.11,.06], [4.25,.03]]) {
        this.tone(pitch * overtone, pitch * overtone, 1.25 / Math.sqrt(overtone), level);
      }
      return;
    }
    const pitch = second ? 1.22 : 1;
    this.burst(1540 * pitch, 1000, .053, 1.32);
    this.burst(920 * pitch, 570, .086, 1, .009);
    this.burst(2450 * pitch, 980, .136, 1, .02);
    this.burst(1200, 600, .32, .36, .051);
    this.tone(356 * pitch, 162, .102, .24, 0, 'triangle');
  }
  launch(sting, twinSlash, tide) {
    if (tide) {
      this.burst(520,3600,.44,.77,0,.15);
      this.burst(3500,700,.43,.42,.12,.09);
      this.tone(270,840,.27,.16,.035);
    }
    if (twinSlash) {
      for (const delay of [.018,.105]) {
        this.burst(7800,720,.16,.84,delay,.026);
        this.tone(1520,360,.15,.11,delay,'triangle');
      }
    }
    if (sting) {
      this.tone(870,194,.25,.17,0,'triangle');
      this.tone(932,210,.26,.15,.018,'triangle');
      this.burst(6300,1050,.24,.38,.03);
    }
    this.tone(172, 56, .22, .42);
    this.burst(440, 3400, .21, .53, 0, .08);
  }
  impact(kind) {
    if (kind === 'tide' || kind === 'undertow') {
      this.burst(5400,480,.49,.95,0,.022);
      if(kind==='tide') this.tone(195,45,.37,.62);
      else [554,830,1108].forEach((hz,i)=>this.tone(hz*.75,hz,.25,.19,i*.068));
    } else if (kind === 'needle_hit') {
      this.tone(340,648,.23,.34,0,'triangle');
      this.tone(660,990,.28,.25,.09,'triangle');
    } else if (kind === 'kick_ko' || kind === 'kick_counter') {
      this.tone(420,175,.18,.40,0,'triangle');
      this.tone(250,100,.28,.52,.11,'triangle');
      this.burst(2400,290,.27,.68,.10);
    } else if (kind === 'poison') {
      this.burst(3500,220,.64,.86);
      [622,554,466,293].forEach((pitch,i)=> this.tone(pitch,pitch*.54,.43,.24,.062*i,'triangle'));
    } else if (kind === 'block' || kind === 'clash') {
      this.burst(4600, 1000, .32, .9);
      this.tone(1060, 910, .31, .28);
      this.tone(1662, 1700, .47, .15);
    } else if (kind === 'break' || kind === 'hit' || kind === 'advantage' || kind === 'counter' || kind === 'donkey_loss') {
      this.tone(150, 41, .43, .87);
      this.tone(285, 76, .19, .36, .006, 'triangle');
      this.burst(1110, 145, .35, 1.6);
      this.burst(4000, 790, .18, .9);
      if (kind === 'break' || kind === 'advantage') {
        this.burst(4100, 580, .51, .95, .065);
        this.tone(90, 50, .41, .58, .08);
      }
    } else if (kind === 'guard') {
      this.tone(270, 122, .24, .27);
    } else {
      this.tone(412, 830, .2, .22);
      this.tone(830, 1244, .24, .17, .065);
    }
  }
  finish(won) {
    const notes = won ? [392, 494, 587, 784, 987] : [370, 330, 246, 196];
    notes.forEach((f,i) => {
      this.tone(f, f, .64, .31, i * .104, 'triangle');
      this.tone(f / 2, f / 2, .67, .21, i * .104);
    });
  }
}
if (typeof module !== 'undefined') module.exports = AudioKit;
