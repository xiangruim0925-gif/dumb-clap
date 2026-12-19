// Each atlas has separate idle, clap/charge, guard and attack illustrations.
// Rectangles include an anchor and a ground line [left, top, right, bottom, pivot, base].
const FRAMES = {
  queen: [[0,0,636,619,309,611],[642,0,1254,619,930,611],
          [0,620,568,1254,290,1239],[575,620,1254,1254,946,1239]],
  'queen-back': [[0,0,594,615,298,604],[599,0,1254,615,901,604],
                 [0,616,531,1254,294,1240],[537,616,1254,1254,871,1192]],
  bear: [[0,0,640,619,310,602],[645,0,1254,619,942,602],
         [0,621,595,1254,312,1221],[596,621,1254,1254,978,1221]],
  'bear-back': [[0,0,614,622,294,599],[617,0,1254,622,905,599],
                [0,624,548,1254,284,1213],[550,624,1254,1254,875,1230]],
  mantis: [[0,0,610,625,290,585],[620,0,1254,625,933,585],
           [0,626,564,1254,283,1182],[565,626,1254,1254,942,1194]],
  'mantis-back': [[0,0,600,625,295,566],[610,0,1254,625,905,566],
                  [0,626,555,1254,266,1157],[564,626,1254,1254,856,1163]],
  aobing: [[0,0,622,610,312,550],[622,0,1254,610,946,550],
           [0,610,618,1254,302,1185],[618,610,1254,1254,972,1185]],
  'aobing-back': [[0,0,610,612,314,575],[610,0,1254,612,940,575],
                  [0,625,607,1254,310,1201],[607,625,1254,1254,908,1201]]
};
// Charge orb centers relative to the foot anchor, in units of actor size.
const ORBS = {
  queen:  {color:'#ce48ff', back:[.224,.596], front:[-.10,.51]},
  bear:   {color:'#ff7926', back:[.216,.630], front:[-.09,.51]},
  aobing: {color:'#19eaff', back:[.284,.438], front:[-.234,.235]},
  mantis: {color:'#8fff39', back:[.250,.586], front:[-.177,.586]},
  hole: {color:'#3aa9ff', back:[0,.45], front:[0,.45]}
};
const TEAMS = ['#08dfff', '#ff572c'];
const TAU = 2 * Math.PI;
const clamp01 = value => Math.max(0, Math.min(1, value));
const easeOut = n => 1 - Math.pow(1 - clamp01(n), 3);
const mix = (a, b, amount) => a + (b - a) * amount;

class Arena {
  constructor(canvas, images) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.embers = Array.from({length: 55}, (_,i) => ({
      x: Math.random(), y: Math.random(), speed: .022 + Math.random() * .045,
      phase: i * 2.4, r: .65 + Math.random()*1.8
    }));
    this.sheets = images;
  }

  ellipse(x, y, rx, ry, color, line = 0) {
    const c = this.c;
    c.beginPath();
    if (c.ellipse) c.ellipse(x, y, Math.max(0,rx), Math.max(0,ry), 0, 0, TAU);
    else {
      c.save();
      c.translate(x,y);
      c.scale(Math.max(.0001,rx),Math.max(.0001,ry));
      c.arc(0,0,1,0,TAU);
      c.restore();
    }
    if (line) {
      c.strokeStyle = color;
      c.lineWidth = line;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  glow(x,y,r,color,amount = 1) {
    const c = this.c;
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(.18, color);
    g.addColorStop(1, color + '00');
    c.save();
    c.globalAlpha *= amount;
    this.ellipse(x,y,r,r,g);
    c.restore();
  }
  wind(time) {
    const c = this.c;
    const unit = Math.min(this.h,this.w)/780;
    c.save();
    for (const {x,y,speed,phase,r} of this.embers) {
      const u = (y + time*speed)%1;
      const px = x*this.w + 30*unit*Math.sin(phase + time*.8);
      const py = (1-u)*this.h;
      c.globalAlpha = .8*Math.sin(Math.PI*u)*(.73+.27*Math.cos(phase+time*3));
      this.ellipse(px,py,r*unit,r*unit,'#ffdb86');
    }
    c.restore();
  }

  shadow(actor,time) {
    const c = this.c;
    const {x,ground,size,side,queen} = actor;
    const color = TEAMS[side];
    c.save();
    c.translate(x,ground);
    c.scale(size,size*.20);
    const r = queen ? .43 : .535;
    const g = c.createRadialGradient(0,0,0,0,0,r*1.08);
    g.addColorStop(0,'#030818dd');
    g.addColorStop(.69,'#08092083');
    g.addColorStop(1,'#09082100');
    this.ellipse(0,0,r*1.08,r*1.08,g);
    this.ellipse(0,0,r,r,color+'21');
    this.ellipse(0,0,r,r,color+'b6',.006);
    this.ellipse(0,0,r*.95,r*.95,'#ffde9b94',.004);
    if(actor.hero==='aobing'){
      for(let j=0;j<3;j++){
        const v=(time*.51+j/3)%1;
        c.globalAlpha=(1-v)*.85;
        const wave=.32+v*.37;
        this.ellipse(0,0,wave,wave,j===1?'#ffffff':'#45faff',.014*(1-v));
      }
      c.globalAlpha=1;
    }
    c.lineWidth=.013;
    for (let j=0;j<8;j++) {
      const a=time*.32+j*TAU/8;
      c.beginPath();
      c.arc(0,0,r*1.035,a,a+.38);
      c.strokeStyle=j%2?'#ffe7a7cc':color;
      c.stroke();
    }
    c.restore();
  }

  person(actor) {
    const {side,hero,pose,x,y,size,home,dead} = actor;
    if(hero==='hole'){
      const radius=size*.30,cy=y-size*.45;
      const c=this.c;c.save();if(dead)c.globalAlpha=1-dead*.82;
      this.glow(x,cy,radius*1.35,'#168cff',.7);
      this.ellipse(x,cy,radius,radius,'#3aa9ff');
      this.ellipse(x,cy,radius*.84,radius*.84,'#000208');
      c.restore();return;
    }
    const sheet = hero + (!home && !side ? '-back' : '');
    const [left,top,right,bottom,pivot,base] = FRAMES[sheet][pose];
    const s = size / 604;
    const c = this.c;
    c.save();
    c.translate(x,y);
    c.scale(home && !side ? -s : s,s);
    if (dead) c.globalAlpha = 1 - dead*.82;
    // The phone build uses smaller copies of the same 1254 px sprite sheets.
    const image=this.sheets[sheet],ratio=image.width/1254;
    c.drawImage(image,left*ratio,top*ratio,(right-left)*ratio,(bottom-top)*ratio,
      left-pivot,top-base,right-left,bottom-top);
    c.restore();
  }

  // Short, deterministic ballistic sparks, so a pause never advances an effect.
  sparks(x,y,r,progress,color,count) {
    const c = this.c;
    if (progress < 0 || progress >= 1) return;
    c.save();
    c.globalAlpha = 1 - progress * progress;
    for (let j = 0; j < count; j++) {
      const angle = 2.4 * j;
      const speed = (.36 + .64 * ((j * 157) % 29) / 29) * r;
      const d = speed * (progress + .12);
      const len = r * (.16 - .1 * progress) * (j%3 ? 1 : 1.4);
      c.save();
      c.translate(x + Math.cos(angle) * d, y + Math.sin(angle) * d + r * .46 * progress * progress);
      c.rotate(angle + progress * .26);
      c.fillStyle = j%3 ? color : '#fffbd4';
      c.beginPath();
      c.moveTo(0,0);
      c.lineTo(-len,.013*r);
      c.lineTo(-len*1.72,0);
      c.lineTo(-len,-.013*r);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.restore();
  }
  shield(x,y,r,amount) {
    const c = this.c;
    if (amount <= 0) return;
    c.save();
    c.globalAlpha = amount;
    c.translate(x,y);
    c.scale(.58,1);
    const g = c.createRadialGradient(0,0,r*.2,0,0,r);
    g.addColorStop(0,'#2482ff22');
    g.addColorStop(.82,'#219dff77');
    g.addColorStop(1,'#7efffff5');
    this.ellipse(0,0,r,r,g);
    c.save();
    c.clip();
    c.strokeStyle = '#a9efff68';
    c.lineWidth = .006*r;
    const cell = r*.155;
    for (let row=-4; row<=4; row++) {
      for (let col=-5; col<=5; col++) {
        const cx = col*1.5*cell;
        const cy = (row + (col%2 ? .5 : 0))*Math.sqrt(3)*cell;
        c.beginPath();
        for (let j=0; j<6; j++) {
          c.lineTo(cx + Math.cos(j*TAU/6)*cell,cy + Math.sin(j*TAU/6)*cell);
        }
        c.closePath();
        c.stroke();
      }
    }
    c.restore();
    c.beginPath();
    c.arc(0,0,r*.93,3.7,5.22);
    c.strokeStyle = '#faffffb5';
    c.lineWidth = r*.036;
    c.stroke();
    this.ellipse(0,0,r,r,'#eeffff',.014*r);
    this.ellipse(0,0,r*1.05,r*1.05,'#36dbff',.018*r);
    c.restore();
  }
  shot(x,y,r,color,dir,progress) {
    const c = this.c;
    c.save();
    c.translate(x,y);
    c.scale(dir,1);
    const tail = c.createLinearGradient(-r*3,0,0,0);
    tail.addColorStop(0,color+'00');
    tail.addColorStop(.8,color);
    tail.addColorStop(1,'#ffffff');
    c.fillStyle = tail;
    for (let j=-2; j<=2; j++) {
      c.beginPath();
      c.moveTo(-r*(j===0 ? 4.8 : 2.6),r*j*.5);
      c.lineTo(0,r*(j*.32-.36));
      c.lineTo(0,r*(j*.32+.36));
      c.fill();
    }
    this.glow(0,0,r*1.95,color);
    const core = c.createRadialGradient(r*.32,-r*.12,0,0,0,r);
    core.addColorStop(0,'white');
    core.addColorStop(.45,'#eaffff');
    core.addColorStop(.72,color);
    core.addColorStop(1,color+'88');
    this.ellipse(0,0,r,r*.95,core);
    c.strokeStyle = '#fffef4';
    c.lineCap = 'round';
    c.lineWidth = .1*r;
    for (let j=0; j<3; j++) {
      const angle = progress*4 + j*TAU/3;
      c.beginPath();
      c.arc(0,0,r*.91,angle,angle+1.45);
      c.stroke();
    }
    for (let j=0; j<12; j++) {
      const px = (j*1.33 + progress * 4.3) % 4;
      const py = (j%2 ? -1 : 1) * (.54 + (j%6) * .14);
      c.fillStyle = j%3 ? '#ffffffdb' : color;
      c.fillRect(-px*r,py*r,r*.56,r*.042);
    }
    c.restore();
  }

  // Project the two stations onto different depths of the same stage. Positions
  // used for the shadows, impacts and trajectories all come from these anchors.
  station(side, hero, home) {
    const {w,h,tall} = this;
    const queen = hero === 'queen';
    const dir = side ? -1 : 1;
    let offset, ground, size;
    if (home) {
      offset = tall ? .242 : .195;
      ground = tall ? .498 : .683;
      size = tall ? Math.min(.405*w,.233*h) : Math.min(.302*w,.535*h);
    } else {
      offset = tall ? .258 : .245;
      ground = tall ? (side ? .468 : .746) : (side ? .563 : .778);
      size = tall ? Math.min(w*(side ? .352:.482),h*(side ? .216:.294)) :
        Math.min(w*(side ? .253:.332),h*(side ? .336:.463));
    }
    if (queen) size *= .91;
    return {side,hero,queen,home,dir,x:w*(side?1-offset:offset),ground:h*ground,size};
  }

  animateActor(a,state,p,time,t) {
    const {queen,home,size,side,dir} = a;
    const reduced = state.prefs.motion === 'reduced';
    const result = home ? null : state.result;
    const move = result ? result.used[side] : -1;
    const attack = move>=2 && move!==6;
    const clap = !home && !result && p<.29;
    a.move = move;
    a.pose = result && p < .90 ? (attack ? 3 : move+1) : clap ? 1 : 0;
    // An arcing leap follows the same diagonal as the line between the bases.
    const dash = attack ? easeOut(p/.31)*(1-easeOut((p-.65)/.35)) : 0;
    const recoil = result?.hit===side && t>0 ? Math.sin(Math.PI*clamp01(t/.91)) : 0;
    const travel = ((queen ? .12:.27)*dash-.11*recoil) * size * (reduced ? .15:1);
    a.x+=dir*travel;
    a.ground-=dir*travel*.25;
    const lift = queen ? .117 + (reduced ? 0 : .022*Math.sin(time*3.4+side)) : 0;
    const leap = !reduced && attack ? .06*Math.sin(Math.PI*clamp01(p/.32)) : 0;
    a.dead = result?.winner===1-side ? easeOut((t-.15)/.85) : 0;
    a.y = a.ground-size*(lift*(1-a.dead) + leap + .055*recoil);
    if (recoil && result.kind !== 'poison') a.pose = 0;
    a.aim = [a.x+dir*size*.12, a.y-size*.495];
    a.color = ORBS[a.hero].color;
  }

  aura(a,state,t,p) {
    const {side,move,pose,x,y,size,dir,color} = a;
    const reduced = state.prefs.motion === 'reduced';
    if (pose===1) {
      const [dx,dy] = ORBS[a.hero][side ? 'front' : 'back'];
      const cx = x+size*dx, cy = y-size*dy;
      const charging=move===0;
      const f=charging ? p : p/.29;
      this.glow(cx,cy,size*(charging ? .235:.14),color,charging ? .74:.5);
      if (!reduced) {
        this.sparks(cx,cy,size*(charging ? .425:.22),charging?1-f:f,charging?color:'#ffe591',charging?15:10);
      }
    } else if (pose===2) {
      this.shield(x+dir*.27*size,y-size*.46,.476*size,clamp01(7*p)*clamp01(6*(.93-p)));
    }
    if (state.result?.kind==='poison' && side===state.result.hit && t>0) {
      this.glow(x,y-.48*size,.65*size,'#9727ff',.52);
      if (!reduced) this.sparks(x,y-.5*size,.7*size,t,'#c776ff',38);
    }
  }

  sting(x,y,r,progress) {
    const c=this.c;
    this.glow(x,y,r*2.15,'#d25cff',.75);
    c.save();
    c.translate(x,y);
    c.scale(r,r);
    const tail=c.createLinearGradient(-4.2,0,1,0);
    tail.addColorStop(0,'#8b18ff00');
    tail.addColorStop(.62,'#b645ff');
    tail.addColorStop(1,'#fff8fc');
    c.fillStyle=tail;
    for (const sign of [-1,1]) {
      c.beginPath();
      c.moveTo(-4.8,sign*.86);
      c.quadraticCurveTo(-1.6,sign*(1-progress),.62,0);
      c.lineTo(-1.4,-sign*.52);
      c.fill();
    }
    c.fillStyle='#603482';
    c.strokeStyle='#ffdb62';
    c.lineWidth=.09;
    c.beginPath();
    c.moveTo(1.45,0);c.lineTo(-.88,-.47);c.lineTo(-.58,0);c.lineTo(-.88,.47);c.closePath();
    c.fill();c.stroke();
    c.fillStyle='#fff5ba';
    c.beginPath();c.moveTo(1.42,0);c.lineTo(-.88,-.47);c.lineTo(-.58,0);c.fill();
    c.restore();
  }

  // Twin crescents close into a cross as they reach the shield.
  twinSlash(x,y,r,progress,trail) {
    const c=this.c;
    this.glow(x,y,r*1.65,'#84ff1d',.85);
    c.save();
    c.translate(x,y);
    c.scale(r,r);
    const jade=c.createLinearGradient(-3,0,.65,0);
    jade.addColorStop(0,'#00df8e00');
    jade.addColorStop(.68,'#83ff20b0');
    jade.addColorStop(1,'#f8ffb2');
    for (const sign of [-1,1]) {
      c.save();
      c.scale(1,sign);
      if (trail) {
        c.fillStyle=jade;
        c.beginPath();
        c.moveTo(-4.6,-1.75);
        c.quadraticCurveTo(-2.3,-.32,.52,.18);
        c.lineTo(-.16,-.67);
        c.lineTo(-3.2,-1.98);
        c.fill();
      }
      c.rotate(-.41-.47*progress);
      c.fillStyle=jade;
      c.beginPath();
      c.moveTo(-1,-2.38);
      c.quadraticCurveTo(1.64,0,-.66,2.38);
      c.quadraticCurveTo(.65,0,-1,-2.38);
      c.fill();
      c.fillStyle='#ffffdc';
      c.beginPath();
      c.moveTo(-.78,-2.16);
      c.quadraticCurveTo(1.45,0,-.52,2.17);
      c.quadraticCurveTo(1.15,0,-.78,-2.16);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  // The local x axis points at the target. Mirror the vertical axis when
  // launching from the far side so that the crest always rolls upwards.
  tide(r,dir,phase,reduced){
    const c=this.c;
    c.save();
    const scale=r*(reduced?1.62:1.1+.89*phase);
    c.scale(scale,dir*scale);
    this.glow(-.38,0,2.05,'#16dcff',.78);
    const sea=c.createLinearGradient(-3.75,0,-.28,0);
    sea.addColorStop(0,'#248dff00');
    sea.addColorStop(.68,'#16efffcc');
    sea.addColorStop(1,'#fff');
    for(let i=-3;i<=3;i++){
      const dy=i*.27, roll=reduced?0:.29*Math.sin(phase*7+i*.93);
      c.fillStyle=sea;
      c.beginPath();
      c.moveTo(-3.8,dy+roll);
      c.quadraticCurveTo(-2.1,dy-roll,-.62,dy-.25);
      c.lineTo(-.5,dy+.18);
      c.quadraticCurveTo(-2,dy-roll+.14,-3.8,dy+roll);
      c.fill();
    }
    // Trace the water dragon on the skill icon so the crest keeps its painted
    // edges at high speed and shares the same texture on low-memory devices.
    c.save();
    c.scale(1/454,1/454);
    c.translate(-685,-510);
    c.beginPath();
    c.moveTo(121,55);
    for(const [cx,cy,x,y] of [
      [535,-81,768,160],[819,94,851,177],[964,258,986,196],
      [1052,329,1151,305],[1156,269,1129,257],[1299,344,1151,455],
      [1185,368,1121,407],[1081,360,1027,429],[909,559,1051,521],
      [1056,666,960,685],[1046,575,878,615],[955,535,788,533],
      [463,603,838,799],[953,835,1117,756],[856,996,497,939],
      [253,926,111,780],[203,803,288,788],[141,676,56,647],
      [124,650,201,620],[103,588,9,599],[207,513,232,407],
      [162,495,32,464],[139,360,209,250],[315,166,331,132],
      [348,25,121,55]
    ])c.quadraticCurveTo(cx,cy,x,y);
    c.clip();
    c.drawImage(this.sheets['tide-art'],0,0,1254,1254);
    c.restore();
    this.glow(.28,.31,.31,'#65ffff',.95);
    this.ellipse(.28,.31,.081,.081,'#fffbe0');
    if(!reduced)for(let j=0;j<30;j++){
      const u=(j*.47+phase*.85)%1;
      const x=.35-u*(1.21+j%6*.61);
      const y=(j%2?1:-1)*(.66+(.62+.15*(j%5))*u-u*u*.83);
      const d=(1-u)*(.058+.018*(j%5));
      this.ellipse(x,y,d,d,j%3?'#fff':'#68fcff');
    }
    c.restore();
  }

  exchange(actors,result,p,t,reduced) {
    const c=this.c;
    const [a,b]=actors;
    const mid=[(a.aim[0]+b.aim[0])/2,(a.aim[1]+b.aim[1])/2];
    const guard = result.kind==='block'||result.kind==='poison';
    const target = result.leader===-1 ? null : actors[1-result.leader];
    const goal = !target ? mid : guard ?
      [target.x+target.dir*target.size*.50, target.aim[1]] : target.aim;
    const phase = clamp01((p-.092)/(.39-.092));
    for (const actor of actors) {
      const {move,side,dir,x,y,size,queen,color} = actor;
      if (move<2 || move===6 || p<.092 || t>=0) continue;
      const both = actors[1-side].move>=2 && actors[1-side].move!==6;
      const wins = result.leader===side;
      if (both && !wins && target && phase>=.5) continue;
      const launch = [x+dir*size*(queen ? .31:.39), y-size*(queen ? .28:actor.hero==='aobing' ? .67:.47)];
      const end = both && (!wins || phase<.5) ? mid : goal;
      const begin = both && wins && phase>=.5 ? mid : launch;
      const travel = !both || !target ? phase : wins && phase>=.5 ? phase*2-1 : phase*2;
      const sx=mix(begin[0],end[0],travel), sy=mix(begin[1],end[1],travel);
      const r=(move===3 ? .131:.091)*mix(size,actors[1-side].size,phase);
      c.save();
      c.translate(sx,sy);
      c.rotate(Math.atan2(end[1]-begin[1],end[0]-begin[0]));
      if (move===5) this.tide(r,dir,phase,reduced);
      else if (move===4) this.sting(0,0,r,phase);
      else if (move===3 && actor.hero==='mantis') this.twinSlash(0,0,r,phase,!reduced);
      else this.shot(0,0,r,move===3?'#ff3861':color,1,phase);
      c.restore();
    }
    if (t<0 || t>=1) return;
    const [gx,gy]=goal;
    const size=target ? target.size : (a.size+b.size)*.5;
    const slashed=result.kind==='break' && actors[result.leader].hero==='mantis';
    const sea=result.kind==='tide'||result.kind==='undertow'||(result.kind==='clash'&&result.used[0]===5);
    const color=sea?'#3aefff':guard?'#6aedff':slashed?'#a6ff41':result.used.includes(3)?'#ff4768':result.used.includes(4)?'#dc73ff':'#ffa229';
    if (!reduced) {
      const force=1-easeOut(t/.9);
      this.glow(gx,gy,size*.69,color,force);
      this.ellipse(gx,gy,size*(.10+.42*t),size*(.10+.42*t),'rgba(255,255,255,'+force+')',size*.013);
      this.sparks(gx,gy,size*.69,t,color,36);
      if (result.kind==='undertow'){
        const caster=actors[result.leader];
        for(let j=0;j<9;j++){
          const u=clamp01(t*1.35-.028*j);
          const x=mix(gx,caster.aim[0],u);
          const y=mix(gy,caster.aim[1],u)-size*.4*Math.sin(Math.PI*u);
          this.glow(x,y,size*(.16-.011*j),'#39eaff',1-t*t);
        }
      }
      if (slashed) {
        c.save();
        c.globalAlpha=clamp01(1.25-t*2);
        this.twinSlash(gx,gy,size*(.17+.16*easeOut(t)),1,false);
        c.restore();
      }
      if (result.kind==='poison') {
        const victim=actors[result.hit];
        const f=easeOut(t/.51);
        this.glow(mix(gx,victim.aim[0],f),mix(gy,victim.aim[1],f),size*.19,'#d157ff',1-.63*t);
      }
    }
    if (result.hit===-1) return;
    const actor=actors[result.hit];
    const lethal=result.kind==='poison';
    const labelSize=Math.min(this.h*.075, this.w*.064);
    c.font = 'italic 1000 '+Math.round(labelSize)+'px "Segoe UI",sans-serif';
    c.textAlign='center';
    c.lineJoin='round';
    c.lineWidth=.16*labelSize;
    c.strokeStyle='#160f2f';
    c.fillStyle=lethal?'#efa3ff':'#fff194';
    const tx=actor.x+actor.dir*actor.size*.43;
    const ty=actor.y-actor.size*(.58+.20*easeOut(t));
    c.strokeText(lethal?'K.O.':'−1',tx,ty);
    c.fillText(lethal?'K.O.':'−1',tx,ty);
  }

  draw(state,time,p,background) {
    const {w,h,c} = this;
    if (!w || !h) return;
    const home=state.page==='home';
    const reduced=state.prefs.motion==='reduced';
    const result=home?null:state.result;
    const impact=result && result.used.some(m=>m>=2&&m!==6);
    const t=(p-.39)/.61;
    const shake=!reduced && impact && t>=0 ? Math.pow(1-t,5)*h*.009 : 0;
    c.clearRect(0,0,w,h);
    if (background) background();
    c.save();
    if (shake) c.translate(Math.sin(t*83)*shake,Math.cos(t*77)*shake*.68);
    const actors=state.players.map((player,i)=>{
      const a=this.station(i,player.hero,home);
      this.animateActor(a,state,p,time,t);
      return a;
    });
    for(const actor of actors) if(!actor.side || !state.waiting) this.shadow(actor,reduced?0:time);
    for(const actor of [actors[1],actors[0]]) {
      if(actor.side && state.waiting) continue;
      this.person(actor);
      if (!home) this.aura(actor,state,t,p);
    }
    if (impact) this.exchange(actors,result,p,t,reduced);
    if (!reduced) this.wind(time);
    c.restore();
  }
}
if (typeof module !== 'undefined') module.exports = Arena;
