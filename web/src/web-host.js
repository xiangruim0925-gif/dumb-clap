'use strict';
(() => {
  const canvas=document.querySelector('canvas'), main=document.querySelector('main');
  const status=document.querySelector('#status');
  const local=location.hostname==='127.0.0.1' || location.hostname==='localhost';
  const access=main.dataset.rooms==='local';
  const incoming=access?new URLSearchParams(location.search).get('room'):null;
  const load=src=>new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>reject(Error('图片加载失败'));
    img.src=src;
  });
  const storage=(store,name,value)=>{
    try {
      const k='dumb-clap-'+name;
      if(value!==undefined)store.setItem(k,JSON.stringify(value));
      return JSON.parse(store.getItem(k));
    } catch { return null; }
  };
  let last='', game;
  const host={
    canvas, local, incoming, offline:!access, desktop:true, requestFrame:fn=>requestAnimationFrame(fn),
    motion:matchMedia('(prefers-reduced-motion: reduce)').matches?'reduced':'full',
    fullscreen:document.fullscreenEnabled?()=>(
      document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
    ).catch(()=>{}):null,
    clock:()=>Date.now(), hidden:()=>document.hidden, image:k=>load(window.clapArt?.[k]||(/^(hole|donkey|medic)(?:-|$)/.test(k)?'assets/'+k+'.webp':'../assets/'+k+'.png')),
    newId:()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''),
    save:(key,value)=>{
      if(key!=='prefs'&&!access)return null;
      try {
        const result=storage(key==='prefs'?localStorage:sessionStorage,key,value);
        if(key!=='prefs'||result||value!==undefined)return result;
        const old=JSON.parse(localStorage.getItem('dumb-clap-settings-v1'));
        return old?{...old,hero:old.blue,cpu:old.red}:null;
      }catch{return null;}
    },
    size:()=>({width:innerWidth,height:innerHeight,ratio:devicePixelRatio}),
    makeAudio:()=>new AudioContext({latencyHint:'interactive'}),
    qr:code=>load('/qr?room='+code),
    copy:async text=>{
      try {await navigator.clipboard.writeText(text);}
      catch {
        const t=document.createElement('textarea');
        t.value=text;
        t.style.userSelect='text';document.body.appendChild(t);t.select();
        const ok=document.execCommand('copy');t.remove();
        if(!ok)window.prompt('邀请好友',text);
      }
    },
    newGuest:code=>window.open('/?room='+code,'_blank','noopener,popup=yes,width=1060,height=640'),
    remember:code=>{
      if(!access)return;
      history.replaceState(null,'',location.pathname+(code?'?room='+code:''));
    },
    async send(data){
      if(!access)return {error:'请双击「开始试玩.cmd」开启好友房'};
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),2700);
      try{
        const r=await fetch('/api',{method:'POST',signal:controller.signal,
          headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
        if(!r.ok) throw Error('无法连接房间');
        return await r.json();
      } finally {clearTimeout(timer);}
    },
    surface(state,buttons,w,h,message,replay) {
      if(status.textContent!==message)status.textContent=message;
      const slider=main.querySelector('input');
      if(slider&&replay)slider.value=replay.index+1;
      const signature=state+'|'+w+'|'+h+'|'+buttons.map(b=>[b.label,b.x,b.y,b.w,b.h].join(',')).join('|');
      if(last===signature)return;
      last=signature;
      const active=document.activeElement?.getAttribute('aria-label');
      // Preserve the native range element (and pointer capture) while a drag
      // switches the play button to paused and changes the current round.
      if(slider&&replay)main.querySelectorAll('button').forEach(el=>el.remove());
      else main.replaceChildren();
      main.dataset.screen=state;
      for(const b of buttons) {
        const seek=b.id==='seek';
        const el=seek?(slider||document.createElement('input')):document.createElement('button');
        el.setAttribute('aria-label',b.label);
        Object.assign(el.style,{left:100*b.x/w+'%',top:100*b.y/h+'%',width:100*b.w/w+'%',height:100*b.h/h+'%'});
        if(seek){
          el.type='range';el.min=1;el.max=replay.length;el.value=replay.index+1;
          el.oninput=()=>game.seek((Number(el.value)-1)/Math.max(1,replay.length-1));
        }else el.onclick=()=>{el.blur();game.tap(b.label);};
        if(!el.isConnected)main.appendChild(el);
        if(b.label===active)el.focus();
      }
    }
  };
  game=startMini(host,Duel,Arena,AudioKit,createView,Replay);
  game.ready.then(()=>document.querySelector('#loading').remove()).catch(()=>{
    document.querySelector('#loading span').textContent='场地加载失败，请刷新重试';
  });
  addEventListener('resize',game.resize);
  addEventListener('blur',game.blur);
  document.addEventListener('visibilitychange',()=>document.hidden?game.hide():game.show());
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.tagName==='BUTTON')return;
    if(game.key(e.key.toLowerCase()))e.preventDefault();
  });
})();
