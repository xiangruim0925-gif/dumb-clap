'use strict';
// Platform-independent application for the phone, browser preview and WeChat runtime.
function startMini(host,Duel,Arena,AudioKit,createView,Replay) {
  const ids=Object.keys(Duel.heroes);
  const valid=id=>ids.includes(id);
  const saved=host.save('prefs')||{};
  const prefs={mute:!!saved.mute,cue:['bell','none'].includes(saved.cue)?saved.cue:'clap',
    volume:Number.isFinite(saved.volume)?Math.min(100,Math.max(0,saved.volume)):65,
    pace:[600,850,1100].includes(saved.pace)?saved.pace:850,
    motion:(saved.motion||host.motion)==='reduced'?'reduced':'full'};
  const sound=new AudioKit(prefs,host.makeAudio);
  const audio=(method,...args)=>{try{sound[method](...args);}catch{ /* Visual rhythm also works on silent devices. */ }};
  const s={screen:'home',overlay:'',prefs,picks:[valid(saved.hero)?saved.hero:'queen',valid(saved.cpu)?saved.cpu:'bear'],
    match:null,room:null,replay:null,recording:null,code:'',buttons:[],tip:'',tipUntil:0,now:0,busy:false,network:false,qr:null,loading:true};
  const images={};
  let ui,arena,seat,session=0,sequence=0,lastRequest=0,offset=0,latest=0,applied=0;
  let poll,queued=null,past=[],paused=0,hidden=false,pendingMove=null,lastCue='',lastHit='',startAnimation=0;
  const save=()=>host.save('prefs',{...prefs,hero:s.picks[0],cpu:s.picks[1]});
  const tip=(text,ms=1700)=>{s.tip=text;s.tipUntil=host.clock()+ms;};
  const frameKey=()=>s.match?s.match.match+'-'+s.match.round:'';
  function resize(){
    if(!arena)return;
    const {width,height,ratio,top=0,right=0,bottom=0,left=0,menu=0}=host.size();
    const dpr=Math.min(2,ratio||1,2560/Math.max(width,height));
    const scale=width>height?Math.min(width/1120,height/720):Math.min(width/670,height/1070);
    const w=width/scale,h=height/scale;
    host.canvas.width=Math.round(width*dpr);
    host.canvas.height=Math.round(height*dpr);
    if(arena.c.setTransform)arena.c.setTransform(scale*dpr,0,0,scale*dpr,0,0);
    else arena.c.scale(scale*dpr,scale*dpr);
    Object.assign(arena,{w,h,tall:width<=height});
    Object.assign(s,{w,h,tall:arena.tall,top:top/scale,bottom:bottom/scale,menu:menu/scale,
      pad:Math.max(left/scale,right/scale,20)});
  }
  function clearConnection(){
    session++;clearTimeout(poll);
    s.busy=s.network=false;
    s.room=null;seat=null;latest=applied=offset=0;s.qr=null;
    pendingMove=null;host.save('seat',null);host.save('rounds',null);host.remember('');
    s.recording=s.replay=null;
  }
  function home(){
    if(seat)host.send({...seat,op:'leave'}).catch(()=>{});
    clearConnection();
    s.screen='home';s.tip='';s.overlay='';s.match=null;paused=0;
    lastCue=lastHit='';queued=null;
  }
  function nextPoll(delay){
    clearTimeout(poll);
    if(!seat||hidden)return;
    poll=setTimeout(()=>request('state'),delay);
  }
  // Keep only revealed moves from this seat. show and end may both deliver
  // the same round. Never record a tentative pick or assume a missed move.
  function recordRoom(room){
    const heroes=room.players.map(p=>p.hero);
    if(!s.recording || s.recording.match!==room.match){
      const saved=host.save('rounds');
      s.recording={...Replay.create(heroes),match:room.match,code:room.code};
      if(saved?.code===room.code&&saved.match===room.match&&Array.isArray(saved.heroes)&&
          saved.heroes.join()===heroes.join()&&Array.isArray(saved.rounds)&&
          saved.rounds.every(r=>Array.isArray(r?.choices)&&r.choices.length===2&&
            r.choices.every(i=>Number.isInteger(i)&&Duel.moves[i])&&
            (!r.before||(Array.isArray(r.before)&&r.before.length===2&&
            r.before.every((p,i)=>p?.hero===heroes[i])))))s.recording.rounds=saved.rounds;
    }
    const rec=s.recording;
    if(Replay.capture(rec,room))host.save('rounds',rec);
    if(room.stage==='end'){
      const expected=room.round-(room.result?0:1);
      rec.incomplete=rec.rounds.length!==expected;
    }
  }
  function syncView(room){
    const prev=s.match;
    const changed=!prev || prev.round!==room.round || prev.match!==room.match;
    const newStage=changed || prev.stage!==room.stage;
    s.room=room;
    if(changed || room.stage!=='play')pendingMove=null;
    if(pendingMove && room.seq>=pendingMove.seq)pendingMove=null;
    sequence=Math.max(sequence,room.seq||0);
    s.network=false;
    if(room.stage==='lobby') {
      s.screen='room';s.match=null;
      if(room.seats[1])s.overlay='';
    } else {
      s.match=room;
      if(room.stage!=='end'||changed)s.replay=null;
      recordRoom(room);
      s.screen=s.replay?'replay':room.stage==='end'?'end':'play';
      if(newStage) {
        s.tip='';
        if(s.screen==='end'||changed&&room.round===1)s.overlay='';
        if(room.stage==='end')audio('finish',room.winner===0);
        if(room.stage==='show') audio('launch',room.result.used.includes(4),room.result.used.some((m,i)=>m===3&&room.players[i].hero==='mantis'),room.result.used.includes(5));
      }
    }
    if(room.notice)tip(room.notice);
  }
  async function request(op,args={}){
    const joining=op==='join'||op==='create';
    if(joining&&s.busy)return;
    if(!joining&&!seat)return;
    if(joining)s.busy=true;
    clearTimeout(poll);
    const old=session,id=++lastRequest,begin=host.clock();
    const token=seat?.id||host.newId();
    try {
      const room=await host.send({op,id:token,code:seat?.code,hero:s.picks[0],match:s.room?.match,...args});
      const end=host.clock();
      if(old!==session)return;
      if(room.error){
        if(!joining)home();
        else if(args.code) {host.remember('');host.save('seat',null);seat=null;}
        tip(room.error,2600);return;
      }
      if(!room.seats)throw Error('invalid room');
      if(room.now<latest || (room.now===latest&&id<applied))return;
      const diff=room.now-(begin+end)/2;
      offset=joining||Math.abs(diff-offset)>600?diff:offset*.8+diff*.2;
      latest=room.now;applied=id;
      if(joining){
        seat={code:room.code,id:token};
        host.save('seat',seat);host.remember(room.code);
        lastCue=lastHit='';
        s.tip='';s.overlay='';
      }
      syncView(room);
    } catch {
      if(old!==session)return;
      if(joining) {seat=null;tip(host.cloud?'微信云端连接失败，请稍后重试':'房间连接失败，请确认试玩服务正在运行',2700);}
      else if(id>=applied){s.network=true;pendingMove=null;}
    } finally {
      if(old===session){
        if(joining)s.busy=false;
        if(seat){
          const m=s.match;
          const now=host.clock()+offset;
          let delay=host.cloud?1200:s.screen==='play'?300:650;
          if(m&&m.stage==='play') {
            if(now>=m.deadline)delay=host.cloud?320:165;
            else delay=Math.min(host.cloud?1600:520,Math.max(50,m.deadline-now+12));
          } else if(m&&m.stage==='show')delay=Math.max(65,Math.min(host.cloud?1120:380,m.start+1110-now));
          nextPoll(s.network?700:delay);
        }
      }
    }
  }
  function join(code) {
    if(!/^[1-9]\d{5}$/.test(code))return tip('请输入六位房间号');
    request('join',{code});
  }
  function startSolo() {
    s.overlay='';s.screen='play';s.tip='';past=[];queued=null;paused=0;
    lastCue=lastHit='';
    const now=host.clock();
    const players=Duel.start(s.picks),deadline=now+2*prefs.pace;
    s.recording=Replay.create(s.picks);
    s.match={players,stage:'play',round:1,match:0,start:now,deadline,limit:deadline,choice:null,cpu:Duel.cpu(players,past)};
  }
  function solo(now){
    const m=s.match;
    if(m.stage==='play'&&now>=m.deadline){
      m.result=Duel.resolve(m.players,[m.choice,m.cpu]);
      Replay.append(s.recording,m.result.used,m.result.roll);
      if(m.result.kind==='poison')m.result.previousLife=m.players[m.result.hit].life;
      m.players=m.result.next;
      past.push(m.result.used[0]);
      past=past.slice(-4);
      m.start=m.deadline;
      m.stage='show';
      audio('launch',m.result.used.includes(4),m.result.used.some((v,i)=>v===3&&m.players[i].hero==='mantis'),m.result.used.includes(5));
    } else if(m.stage==='show'&&now>=m.start+prefs.pace) {
      if(m.result.winner!==-1){
        m.winner=m.result.winner;m.reason=m.result.kind;
        m.stage='end';s.screen='end';
        audio('finish',m.winner===0);return;
      }
      m.stage='play';m.start=now;m.deadline=now+2*prefs.pace;m.limit=m.deadline;
      m.round++;m.result=null;m.choice=queued;queued=null;
      m.cpu=Duel.cpu(m.players,past);
    }
  }
  function choose(index){
    const m=s.match, now=host.clock()+offset;
    if(s.screen!=='play'||s.overlay||!m||now<m.start)return;
    if(m.stage==='show'&&(s.room||m.result.winner>=0))return;
    const player=m.players[0];
    if(!Duel.canUse(player,index)){
      if(index===Duel.KICK)tip(player.kickSpent?'回头一蹄本局已用':'犟劲 '+player.grit+'/2，掉两血才能踢',900);
      else if(index===4){if(player.hero==='queen')tip('蜂刺已用完',670);}
      else tip('还差 '+(Duel.costFor(player,index)-player.energy)+' 点能量',670);
      return;
    }
    if(s.room){
      if(now>=m.limit || (now>=m.deadline && (m.choice!==null||pendingMove)))return;
      pendingMove={seq:++sequence,move:index};
      request('move',{round:m.round,...pendingMove});
    } else if(m.stage==='show')queued=index;
    else m.choice=index;
    s.tip='';audio('click');
  }
  function pause(){
    if(s.room) {s.overlay='quit';return;}
    paused=host.clock();s.overlay='pause';
  }
  function close(){
    if(s.overlay==='settings'&&paused){s.overlay='pause';return;}
    if(paused) {
      const lost=host.clock()-paused;
      for(const key of ['start','deadline','limit'])s.match[key]+=lost;
      paused=0;
    }
    s.overlay='';
  }
  function back(){
    if(s.overlay)return close();
    if(s.replay){s.replay=null;s.screen='end';return;}
    if(s.screen==='play')return pause();
    if(s.screen==='code')s.screen='friends';
    else home();
  }
  function invite(){
    if(host.share){host.share(s.room.code);return;}
    s.overlay='invite';
    if(!s.qr && !s.room.invite?.includes('127.0.0.1') && !s.room.invite?.includes('localhost')){
      const code=s.room.code;
      host.qr(code).then(q=>{if(s.room?.code===code)s.qr=q;}).catch(()=>{});
    }
  }
  function number(n){
    if(s.screen!=='code'||s.busy)return;
    if(n==='back')s.code=s.code.slice(0,-1);
    else if(s.code.length<6)s.code+=n;
    audio('click');
  }
  function action(id){
    audio('unlock');
    const [what,arg]=id.split(':');
    if(what==='move')return choose(+arg);
    if(what==='digit')return number(arg);
    if(what!=='mute'&&what!=='seek')audio('click');
    if(s.replay){
      const p=s.replay;
      if(what==='back')back();
      if(what==='toggle')p.toggle(host.clock());
      if(what==='step')p.seek(p.index+Number(arg));
      if(what==='speed')p.setSpeed(Number(arg),host.clock());
      if(what==='mute'){prefs.mute=!prefs.mute;audio('volume');save();}
      return;
    }
    switch(what){
      case 'replay':
        if(s.screen!=='end'||!s.recording?.rounds.length||s.room?.seats[0].ready)return;
        s.replay=Replay.player(s.recording,s.room?850:prefs.pace,host.clock(),audio,s.match.winner===0);
        s.screen='replay';s.tip='';break;
      case 'home':home();break;
      case 'back':back();break;
      case 'close':close();break;
      case 'help':s.overlay='help';break;
      case 'settings':s.overlay='settings';break;
      case 'full':host.fullscreen?.();break;
      case 'volume':
        prefs.volume=Math.max(0,Math.min(100,prefs.volume+Number(arg)));
        prefs.mute=!prefs.volume;audio('volume');audio('click');save();break;
      case 'pace':{
        const next={850:600,600:1100,1100:850}[prefs.pace];
        if(paused){
          const m=s.match;
          m.start=paused-(paused-m.start)*next/prefs.pace;
          m.deadline=m.limit=m.start+2*next;
        }
        prefs.pace=next;save();break;
      }
      case 'mute':prefs.mute=!prefs.mute;if(!prefs.volume){prefs.volume=65;prefs.mute=false;}audio('volume');audio('click');save();break;
      case 'cue':prefs.cue={clap:'bell',bell:'none',none:'clap'}[prefs.cue];audio('cue',false);save();break;
      case 'motion':prefs.motion=prefs.motion==='full'?'reduced':'full';save();break;
      case 'hero':
      case 'opponent':
        if(!valid(arg))return;
        if(s.room) {
          if(what==='opponent'||s.room.seats[0].ready)return;
          request('hero',{hero:arg});
        }
        s.picks[what==='hero'?0:1]=arg;save();break;
      case 'solo':startSolo();break;
      case 'friends':if(host.offline)s.overlay='offline';else s.screen='friends';s.tip='';break;
      case 'create':request('create');break;
      case 'code':s.code='';s.screen='code';s.tip='';break;
      case 'join':join(s.code);break;
      case 'invite':invite();break;
      case 'copy':
        host.copy(s.room.invite+'/?room='+s.room.code).then(()=>tip('邀请链接已复制')).catch(()=>tip('复制失败，可分享六位房号'));break;
      case 'guest':host.newGuest(s.room.code);break;
      case 'ready':request('ready',{ready:!s.room.seats[0].ready});break;
    }
  }
  function tap(label){
    const b=s.buttons.find(b=>b.label===label);
    if(b)action(b.id);
  }
  function seek(fraction){
    if(s.replay)s.replay.seek(Math.min(1,Math.max(0,fraction))*(s.replay.length-1));
  }
  let dragging=false;
  function touch(x,y,move=false) {
    const {width,height}=host.size();
    x=x/width*s.w;y=y/height*s.h;
    if(!move)dragging=false;
    if(move&&!dragging)return;
    const b=s.buttons.find(b=>dragging?b.id==='seek':x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
    if(b?.id==='seek'){dragging=true;return seek((x-b.x)/b.w);}
    if(b)action(b.id);
  }
  function key(k){
    if(s.loading)return false;
    audio('unlock');
    if(k==='escape'){back();return true;}
    if(k==='m'){action('mute');return true;}
    if(s.replay){
      if(k===' '||k==='enter')action('toggle');
      if(k==='arrowleft'||k==='arrowright')action(k==='arrowleft'?'step:-1':'step:1');
      return true;
    }
    if(s.overlay) {
      if(k===' '||k==='enter')close();
      return true;
    }
    if(s.screen==='code' && (/^\d$/.test(k)||k==='backspace')){
      number(k==='backspace'?'back':k);return true;
    }
    if(s.screen==='play'){
      const move=Duel.skillsFor(s.match.players[0])['asdfq'.indexOf(k)];
      if(move!==undefined){choose(move);return true;}
    }
    if(k===' '||k==='enter'){
      if(s.screen==='play')pause();
      else if(s.screen==='home'||(!s.room&&s.screen==='end'))startSolo();
      else if(s.screen==='code')join(s.code);
      else if(s.screen==='friends')action('create');
      else if(s.room?.seats[1])action('ready');
      return true;
    }
    return false;
  }
  function draw(){
    if(hidden){host.requestFrame(draw);return;}
    const now=host.clock();
    if(s.tipUntil<=now)s.tip='';
    s.now=paused||now+offset;
    if(s.replay){s.replay.tick(now);s.progress=s.replay.progress;s.now=s.replay.time;}
    if(s.screen==='play'&&!s.room&&!paused)solo(now);
    const m=s.match;
    if(s.screen==='play'&&m) {
      const dt=s.now-m.start;
      const beat=s.room?1500:prefs.pace;
      const showing=m.stage==='show';
      s.choice=showing ? (s.room?null:queued) : pendingMove?.move??m.choice;
      s.progress=showing?Math.min(1,dt/(s.room?1100:beat)):dt<0?1:dt>=beat*2?1:(dt%beat)/beat;
      if(!showing && dt>=0 && dt<beat*2){
        const k=frameKey()+'-'+Math.floor(dt/beat);
        if(lastCue!==k){lastCue=k;audio('cue',dt>=beat);}
      }
      if(showing&&s.progress>=.39&&lastHit!==frameKey()){
        lastHit=frameKey();
        audio('impact',m.result.kind);
      }
    }
    ui((s.replay?s.now:s.now-startAnimation)/1000);
    host.requestFrame(draw);
  }
  function show(incoming){
    hidden=false;
    if(incoming && incoming!==seat?.code && !seat && !s.loading && s.screen==='home')join(incoming);
    else if(seat)request('state');
  }
  function blur(){
    if(s.replay)s.replay.playing=false;
    if(!s.room && s.screen==='play'&&!paused)pause();
  }
  function hide(){
    hidden=true;clearTimeout(poll);blur();
  }
  async function loadImages(){
    const resources=startMini.resources;
    const count=host.imageConcurrency||resources.length;
    for(let i=0;i<resources.length;i+=count){
      await Promise.all(resources.slice(i,i+count).map(async k=>{images[k]=await host.image(k);}));
    }
  }
  const ready=loadImages().then(()=>{
    arena=new Arena(host.canvas,images);resize();
    ui=createView(host,s,arena,images,Duel);
    s.loading=false;startAnimation=host.clock();
    const previous=host.save('seat');
    if(previous&&(!host.incoming||previous.code===host.incoming)){
      seat=previous;
      join(seat.code);
    } else if(host.incoming)join(host.incoming);
    draw();
  });
  return {ready,tap,touch,seek,key,resize,show,hide,blur};
}
startMini.resources=['queen','queen-back','bear','bear-back','mantis','mantis-back','mantis-art','logo','citadel','glyphs','hole','hole-back','hole-portrait','donkey','donkey-back','donkey-portrait','medic','medic-back','medic-portrait'];
if(typeof module!=='undefined')module.exports=startMini;
