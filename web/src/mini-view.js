'use strict';
// All positions are logical canvas units. Web and WeChat use these same hit boxes.
function createView(host,s,arena,images,Duel) {
  const c=arena.c;
  const ink='#07142f', navy='#0a1938', light='#c8dcf8', yellow='#ffdf3d', blue='#6cf4ff', red='#ff8063';
  const ids=Object.keys(Duel.heroes);
  const face={queen:[138,44,256],bear:[155,0,236],mantis:[116,0,200]};
  let w,h,cx,cy,tall,pad,top,bottom,unit,message;
  function shape(x,y,b,d,r) {
    r=Math.min(r,b/2,d/2);
    c.beginPath();c.moveTo(x+r,y);c.lineTo(x+b-r,y);c.quadraticCurveTo(x+b,y,x+b,y+r);
    c.lineTo(x+b,y+d-r);c.quadraticCurveTo(x+b,y+d,x+b-r,y+d);c.lineTo(x+r,y+d);
    c.quadraticCurveTo(x,y+d,x,y+d-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();
  }
  function box(x,y,b,d,r,fill,border,line=2){
    shape(x,y,b,d,r);
    if(fill){c.fillStyle=fill;c.fill();}
    if(border){c.strokeStyle=border;c.lineWidth=line;c.stroke();}
  }
  function fade(y,d,a,b) {
    const g=c.createLinearGradient(0,y,0,y+d);g.addColorStop(0,a);g.addColorStop(1,b);return g;
  }
  function text(str,x,y,size,color='#ffffff',align='center',max=0,outline=0,italic=false,weight=800) {
    str=String(str);
    c.save();
    c.font=(italic?'italic ':'')+weight+' '+Math.round(size)+'px "Segoe UI","Microsoft YaHei","PingFang SC",sans-serif';
    c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';
    c.translate(x,y);
    if(max)c.scale(Math.min(1,max/Math.max(1,c.measureText(str).width)),1);
    if(outline){c.strokeStyle=ink;c.lineWidth=outline;c.strokeText(str,0,0);}
    c.fillStyle=color;c.fillText(str,0,0);
    c.restore();
  }
  function lines(str,x,y,size,width,gap=1.46,color=light){
    c.font='600 '+size+'px "Microsoft YaHei",sans-serif';
    let row='';
    for(const k of str) {
      if(c.measureText(row+k).width>width&&!/^[。！？，、]$/.test(k)){
        text(row,x,y,size,color,'left',width,0,false,600);y+=size*gap;row='';
      }
      row+=k;
    }
    if(row)text(row,x,y,size,color,'left',width,0,false,600);
  }
  function register(id,label,x,y,b,d) {s.buttons.push({id,label,x,y,w:b,h:d});}
  function art(img,sx,sy,sw,sh,x,y,b,d,r,stroke,line=2){
    c.save();shape(x,y,b,d,r);c.clip();c.drawImage(img,sx,sy,sw,sh,x,y,b,d);c.restore();
    if(stroke)box(x,y,b,d,r,null,stroke,line);
  }
  function holeArt(x,y,size){
    c.save();shape(x,y,size,size,Math.round(size*.17));c.clip();
    c.fillStyle='#000208';c.fillRect(x,y,size,size);
    c.shadowColor='#168cff';c.shadowBlur=size*.16;
    c.strokeStyle='#3aa9ff';c.lineWidth=Math.max(2,size*.075);
    c.beginPath();c.arc(x+size/2,y+size/2,size*.37,0,Math.PI*2);c.stroke();
    c.shadowBlur=0;c.strokeStyle='#b0eaff';c.lineWidth=Math.max(1,size*.018);
    c.beginPath();c.arc(x+size/2,y+size/2,size*.41,Math.PI*1.1,Math.PI*1.75);c.stroke();
    c.restore();
  }
  function portrait(id,x,y,size,active,color=blue){
    if(id==='hole'||id==='donkey'||id==='medic'){
      const image=images[id+'-portrait'];
      box(x,y,size,size,12,fade(y,size,ink,active?color:'#465376'));
      art(image,0,0,image.width,image.height,x,y,size,size,12,active?color:'#8595b7',active?4:1.6);
      return;
    }
    const [a,b,sw]=face[id];
    box(x,y,size,size,12,fade(y,size,ink,active?color:'#465376'));
    c.save();
    if(color===blue){c.translate(x*2+size,0);c.scale(-1,1);}
    const ratio=images[id].width/1254;
    art(images[id],a*ratio,b*ratio,sw*ratio,sw*ratio,x,y,size,size,12,active?color:'#8595b7',active?4:1.6);
    c.restore();
  }
  function skill(i,x,y,size) {
    if(i===9||i===10){
      const im=images[i===9?'donkey-portrait':'medic-portrait'];
      box(x,y,size,size,Math.round(size*.17),i===9?'#493318':'#173f3a');
      art(im,0,0,im.width,im.height,x,y,size,size,Math.round(size*.17),i===9?'#edbd69':'#a3f9d1',1.8);
      return;
    }
    if(i===8){holeArt(x,y,size);box(x,y,size,size,Math.round(size*.17),'#edf6ff9c',1.8);return;}
    const im=i===6?images['mantis-art']:images.glyphs;
    const n=i>=6?im.width:im.width/3;
    const m=i>=6?0:i;
    art(im,(m%3)*n,m>2?n*510/512:0,n,n,x,y,size,size,Math.round(size*.17),'#edf6ff9c',1.8);
  }
  function icon(name,x,y,scale,color) {
    c.save();c.translate(x,y);c.scale(scale/24,scale/24);
    c.strokeStyle=color;c.fillStyle=color;c.lineWidth=2.3;c.lineCap='round';c.lineJoin='round';
    const path=(...points)=>{
      c.beginPath();c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);c.stroke();
    };
    const dot=(a,b,r,filled=false)=>{c.beginPath();c.arc(a,b,r,0,Math.PI*2);if(filled)c.fill();else c.stroke();};
    if(name==='back')path(4,-8,-5,0,4,8);
    if(name==='pair'){
      dot(-3,-4,3.7);path(-11,8,-10,5,-7,3,-3,2.5,1,3,4,5,5,8);
      path(4,-8,7,-6,7,-3,5,-1);path(8,3,11,6,11,8);
    }
    if(name==='bot'){
      box(-9,-6,18,14,4,null,color,2);path(0,-10,0,-6);path(-12,-1,-12,3);path(12,-1,12,3);
      dot(-3,1,1.3,true);dot(3,1,1.3,true);
    }
    if(name==='cross'){path(-6,-6,6,6);path(-6,6,6,-6);}
    if(name==='plus'){path(0,-8,0,8);path(-8,0,8,0);}
    if(name==='audio'||name==='mute'){
      path(-2,-8,-7,-3,-10,-3,-10,3,-7,3,-2,8,-2,-8);
      if(name==='audio'){
        for(const rad of [6,10]) {c.beginPath();c.arc(-1,0,rad,-.85,.85);c.stroke();}
      }else{path(3,-3,9,3);path(3,3,9,-3);}
    }
    if(name==='pause'){path(-4,-6,-4,6);path(4,-6,4,6);}
    if(name==='settings'){
      for(const [yy,xx] of [[-7,-3],[0,4],[7,-1]]){
        path(-9,yy,xx-2,yy);path(xx+2,yy,9,yy);dot(xx,yy,2);
      }
    }
    if(name==='help')text('?',0,1,22,color);
    if(name==='map'){
      c.beginPath();c.arc(0,-3,7,Math.PI*.84,Math.PI*2.16);c.lineTo(0,11);c.closePath();c.fill();
      c.fillStyle=ink;dot(0,-3,2.6,true);
    }
    if(name==='check')path(-9,0,-3,6,9,-7);
    if(name==='arrow'){path(-9,0,9,0);path(1,-8,9,0,1,8);}
    if(name==='share'){dot(-7,0,3);dot(6,-7,3);dot(6,7,3);path(-4,-1,3,-6);path(-4,1,3,6);}
    if(name==='exit'){path(0,-9,-9,-9,-9,9,0,9);path(-2,0,10,0,5,-5);path(5,5,10,0);}
    c.restore();
  }
  function button(id,label,m,y,b,d,primary=false,glyph='',font=0) {
    const x=m-b/2;
    const color=primary?ink:'#fff';
    box(x,y+5,b,d,17,primary?'#b56210':'#050d21');
    box(x,y,b,d,17,primary?fade(y,d,'#fff078','#ffc40c'):fade(y,d,'#263f69','#0b1a3a'),primary?'#fff590':'#7e9ac7',2);
    const size=font||Math.min(31,d*.43);
    if(glyph)icon(glyph,x+32,y+d/2,size*1.08,primary?ink:blue);
    text(label,m+(glyph?12:0),y+d/2+1,size,color,'center',b-(glyph?78:32),0,primary);
    if(id)register(id,label,x,y,b,d+4);
  }
  function square(id,name,glyph,x,y,n){
    box(x,y,n,n,14,'#0a1938ed','#d3ebff94');
    icon(glyph,x+n/2,y+n/2,n*.56,'#fff');register(id,name,x,y,n,n);
  }
  function head(){
    const n=tall?65:54;
    if(s.screen==='home'){
      icon('map',pad+16,top+n*.5,n*.65,yellow);
      text('暮光城',pad+43,top+n*.31,25,'#fff','left',0,5,true);
      text('TWILIGHT CITADEL',pad+43,top+n*.75,11,'#fff','left',0,3,true);
    }else square('back','返回','back',pad,top,n);
    const right=w-pad-s.menu;
    square('mute',s.prefs.mute?'开启声音':'静音',s.prefs.mute?'mute':'audio',right-n,top,n);
    square('help','玩法说明','help',right-2*n-13,top,n);
    square('settings','游戏设置','settings',right-3*n-26,top,n);
  }
  function backdrop(){
    const img=images.citadel;
    const dh=tall?h*.88:h;
    if(tall){c.fillStyle='#0a1433';c.fillRect(0,0,w,h);}
    const dw=tall?dh*1.5:w;
    c.drawImage(img,(w-dw)/2,0,dw,dh);
    c.fillStyle=fade(0,h*.26,'#031331ab','#04143300');c.fillRect(0,0,w,h*.26);
    const g=c.createLinearGradient(0,h*.45,0,h);
    g.addColorStop(0,'#040d2600');g.addColorStop(.73,tall?'#07142edb':'#06153673');g.addColorStop(1,'#030c26e6');
    c.fillStyle=g;c.fillRect(0,h*.45,w,h*.55);
  }
  function modal(b,d,title){
    const x=cx-b/2,y=cy-d/2;
    s.buttons=[];
    c.fillStyle='rgba(2,10,30,.68)';c.fillRect(0,0,w,h);
    box(x,y+9,b,d,32,'#050d20');
    box(x,y,b,d,32,fade(y,d,'#1b3761','#07132c'),'#87acd9',2);
    box(cx-45,y,90,5,2,blue);
    text(title,cx,y+56,36,'white','center',b-155,0,true);
    square('back','关闭','cross',x+b-75,y+23,52);
    return {x,y,b,d};
  }
  function tray(side,person,room){
    const b=Math.min(455,w*.342,w/2-pad-7),d=178;
    const bw=tall?Math.min(w*.455,400):b;
    const m=tall?(side?w-pad-bw/2:pad+bw/2):(side?w-pad-b/2:pad+b/2);
    const y=tall?h*.53:h*.705,x=m-bw/2;
    const clr=side?red:blue;
    const height=tall?256:d;
    box(x,y,bw,height,22,fade(y,height,'#152748fa','#08122dfa'),'#a6c6ff66',1.6);
    box(x+13,y,bw-26,4,2,clr);
    const role=side?(room?'好友':'电脑'):'我方';
    box(x+16,y+20,54,30,7,clr);
    text(role,x+43,y+36,18,ink);
    if(!person){
      text('等待入房',x+83,y+35,26,'#becbea','left',0,0,true);
      text('将房间号发给好友',m,y+height*.60,22,'#fff');
      text('两人都准备好后开始',m,y+height*.60+33,17,light);
      return;
    }
    const hero=Duel.heroes[person.hero];
    const selectable=!room||(!side&&!person.ready);
    const gap=tall?10:8, spaces=(ids.length-1)*gap;
    const size=Math.min(tall?70:48,(bw-(tall?32:196)-spaces)/ids.length);
    const row=ids.length*size+spaces, left=tall?m-row/2:x+bw-row-14;
    text(hero.name,x+82,y+35,26,'#fff','left',tall?bw-101:selectable?left-x-92:bw-215,0,true);
    if(selectable){
      const yy=y+(tall?68:36-size/2);
      ids.forEach((k,j)=>{
        const xx=left+j*(size+gap);
        portrait(k,xx,yy,size,k===person.hero,clr);
        register((side?'opponent:':'hero:')+k,(side?'电脑选择':'选择')+Duel.heroes[k].name,xx-3,yy-4,size+6,size+8);
      });
    } else {
      const tag=!person.online?'重连中':person.ready?'已准备':'选英雄中';
      text(tag,tall?m:x+bw-22,y+(tall?96:35),tall?27:20,person.ready?blue:yellow,tall?'center':'right',112);
    }
    const yy=y+(tall?154:77);
    if(!tall)skill(hero.icon,x+17,yy+7,69);
    const px=x+(tall?18:100);
    text(hero.trait,px,yy+9,19,'#ffe38d','left');
    const notes={
      queen:'蜂刺未被挡返次数。普通防御挡满两次会反噬；洞扣次数、不计反噬。',
      bear:'同级攻击对撞获胜。两只熊同级对撞时互相抵消。',
      mantis:'开局 0 能量，破防耗 2 点；普攻被普通防御挡下返 1 点，洞吸收不返。',
      medic:'Q 耗 2 能量，满血可用。截熊普攻和破防返 1 点；命中回 1 血，不超 3 血。',
      donkey:'同级对撞输。掉 2 血后，Q 免费踢一次；遇普攻或蜂刺，50% 秒杀，否则反踢 1 血。',
      hole:'F 破防耗 3 点。Q 洞前两次免费，之后耗 1 点；反击破防额外回能。'
    };
    const width=bw-(px-x)-13;
    lines(notes[person.hero],px,yy+37,tall?18:17,width,1.28);
  }
  function menu(){
    const room=s.room, empty=room&&!room.seats[1];
    const picks=room?room.seats:s.picks.map(hero=>({hero}));
    const players=Duel.start(picks.map(p=>p?.hero||'bear'));
    arena.draw({page:'home',players,prefs:s.prefs,waiting:empty},unit,1,backdrop);
    head();
    const lh=tall?Math.min(h*.225,w*.46):Math.min(w*.23,h*.392);
    const mid=tall?h*.17:h*(room ? .257 : .285);
    c.drawImage(images.logo,cx-lh*.75,mid-lh/2,lh*1.5,lh);
    tray(0,picks[0],room);tray(1,picks[1],room);
    const bw=tall?Math.min(w-2*pad-30,478):Math.min(w*.275,330);
    const by=tall?Math.max(h*.53+286,h*.798):h*.503;
    const bh=tall?78:66;
    if(!room){
      const first=host.offline?'solo':'friends';
      button('friends','好友对战',cx,by+(host.offline?bh+17:0),bw,bh,first==='friends','pair');
      button('solo','人机练习',cx,by+(host.offline?0:bh+17),bw,bh-3,first==='solo','bot');
      if(!tall)text('听两拍，第三拍出招',cx,by+bh*2+56,18,'#fff','center',bw-16,5);
    } else {
      const tagY=tall?h*.295:h*.47;
      box(cx-bw*.47,tagY-27,bw*.94,65,17,'#051733f7','#a4cbfa9e');
      text('房间号',cx-bw*.3,tagY+6,21,light,'center',bw*.27);
      text(room.code.split('').join(' '),cx+bw*.12,tagY+5,32,yellow,'center',bw*.5,0,true);
      if(empty){
        const xx=tall?w*.75:w*.8;
        text('?',xx,h*(tall?.417:.437),tall?96:140,'#e0f3ff','center',0,10,true);
        button('invite','邀请好友',cx,tall?by:h*.56,bw,bh,true,'share');
        if(host.local)button('guest','打开对手窗口',cx,tall?by+bh+17:h*.56+bh+14,bw,bh-6,false,'pair',24);
      } else {
        const mine=room.seats[0].ready;
        button('ready',mine?'取消准备':'准备',cx,tall?by:h*.56,bw,bh,!mine,'check');
        text(mine?'等待好友准备':room.seats[1].ready?'好友已准备':'双方准备后开始',cx,
          (tall?by:h*.56)+bh+37,21,'white','center',bw,5);
      }
    }
  }
  function lobby(){
    const code=s.screen==='code';
    const {x,y,b}=modal(tall?565:515,code?620:404,code?'加入房间':'好友对战');
    if(!code){
      text('创建双人房，或输入好友的房间号',cx,y+121,22,light);
      button('create',s.busy?'正在创建…':'创建房间',cx,y+170,b-108,77,true,'plus');
      button('code','加入房间',cx,y+267,b-108,76,false,'arrow');
    }else{
      for(let i=0;i<6;i++){
        const xx=cx-207+i*70;
        box(xx,y+109,62,68,13,'#071530',s.code.length===i?yellow:'#607ca7');
        text(s.code[i]||'·',xx+31,y+143,37,s.code[i]?'#fff':'#7083a3');
      }
      const padKeys=['1','2','3','4','5','6','7','8','9','back','0','go'];
      padKeys.forEach((k,i)=>{
        const xx=cx-207+(i%3)*141,yy=y+207+Math.floor(i/3)*88;
        const label=k==='go'?'加入':k==='back'?'删除':k;
        box(xx,yy,132,75,14,k==='go'?yellow:'#254269','#708fbb');
        text(label,xx+66,yy+37,29,k==='go'?ink:'#fff');
        register(k==='go'?'join':'digit:'+k,label,xx,yy,132,75);
      });
      text('向房主索取六位房间号',cx,y+578,19,light);
    }
  }
  function badge(side,p){
    const hero=Duel.heroes[p.hero], clr=side?red:blue;
    const inset=side?s.menu:0;
    const b=Math.min((w-2*pad-26)/(tall?2:2.77),480,tall?w/2-pad-12:w/2-pad-inset-125);
    const x=side?w-pad-b-inset:pad,y=tall&&inset?top+94:top,sz=tall?66:80,bar=b-sz-10;
    const px=side?x:x+sz+10;
    portrait(p.hero,side?x+b-sz:x,y,sz,true,clr);
    const heading=(side?(s.room?'好友':'电脑'):'我方')+'   '+hero.name;
    text(heading,side?x+bar:px,y+13,tall?22:23,'white',side?'right':'left',bar,6,true);
    box(px,y+32,bar,28,7,ink);
    for(let i=0;i<Duel.LIFE;i++){
      const dx=(side?2-i:i)*((bar-5)/3),alive=p.life>i;
      box(px+5+dx,y+37,(bar-5)/3-5,18,4,alive?fade(y+37,18,clr,side?'#f53736':'#049cff'):'#344260');
    }
    const cost=Duel.costFor(p,Duel.skillsFor(p)[3]), risk=Duel.atRisk(p);
    const trait=p.hero==='queen'?(risk?'再挡反噬':'蜂刺 ×'+p.stings):p.hero==='mantis'?'双镰 · 2 点破防':p.hero==='hole'?(p.holes?'洞 ×'+p.holes:'洞 · 1 点能量'):p.hero==='donkey'?(p.kickSpent?'一蹄已用':'犟劲 '+(p.grit||0)+'/2'):p.hero==='medic'?'回春针 · 不限次':'强攻 · 同级胜';
    const bw=Math.min(bar,276);
    const ox=side?px+bar-bw:px;
    box(ox,y+62,bw,36,9,'#0b1736ee');
    text('能量 '+p.energy,ox+11,y+81,18,yellow,'left',78);
    if(bw>235)for(let j=0;j<cost;j++)box(ox+80+j*18,y+75,14,11,3,p.energy>j?yellow:'#4c5a77');
    text(trait,ox+bw-10,y+81,18,risk?'#ff9ec8':p.hero==='mantis'?'#c4ff82':light,'right',bw-(bw>235?144:96));
  }
  function moves(m,p){
    const slots=Duel.skillsFor(p),count=slots.length;
    const gap=tall?10:16;
    const bw=Math.min((w-2*pad-(count-1)*gap)/count,tall?149:184);
    const bh=tall?166:95,bx=cx-(bw*count+gap*(count-1))/2;
    const by=h-bottom-bh;
    const lock=s.room&&(m.stage==='show'||s.now<m.start||s.now>=m.limit||(s.now>=m.deadline&&s.choice!==null));
    for(let slot=0;slot<count;slot++){
      const i=slots[slot];
      const move=Duel.moves[i],cost=Duel.costFor(p,i);
      const on=s.choice===i,ok=Duel.canUse(p,i),risk=i===4&&Duel.atRisk(p);
      const dual=i===3&&p.hero==='mantis';
      const x=bx+slot*(bw+gap),y=by-(on?10:0),size=tall?73:69;
      box(x,y+6,bw,bh,18,on?'#b5760c':'#050d26');
      box(x,y,bw,bh,18,fade(y,bh,on?'#664f19':risk?'#962959':i===4?'#55257f':i===5?'#075d7e':dual?'#1a503e':'#1c3860',ink),
          on?yellow:risk?'#ff76a3':ok?(i===5?blue:dual?'#bafb61':i===4?'#deabfb':'#afc9e7'):'#5a6a82',on?4:2);
      c.save();if(!ok)c.globalAlpha=.41;
      skill(i===Duel.KICK?9:i===Duel.NEEDLE?10:i===6?8:dual?6:i,tall?x+(bw-size)/2:x+13,y+12,size);c.restore();
      const tx=tall?x+bw/2:x+bw*.714;
      text(move.name,tx,y+(tall?109:34),tall?25:24,ok?'#fff':'#9aa8ba','center',tall?bw-12:bw*.50+8);
      const info=i===Duel.NEEDLE?'能量 −2':i===Duel.KICK?(p.kickSpent?'已用完':ok?'免费 · 限一次':'犟劲 '+p.grit+'/2'):i===4?(p.stings?'剩 '+p.stings+' 次':'用完'):i===6&&p.holes>0?'免费 · 剩 '+p.holes+' 次':cost<0?'能量 +1':cost===0?'无消耗':'能量 −'+cost;
      text(info,tx,y+(tall?140:65),18,!ok?'#a6afc3':i===4?'#ebb5ff':i===0?'#61f4df':i===1?blue:yellow,'center',bw*.52+15);
      if(!tall&&host.desktop) {
        box(x-6,y-8,33,29,7,'#f9fbff',ink);
        text('ASDFQ'[slot],x+10,y+7,20,ink);
      }
      if(!lock)register('move:'+i,move.name,x,y,bw,bh);
    }
    return by;
  }
  function strip(label,x,y,size=21,max=w-50,color='#fff') {
    const b=Math.min(max,Math.max(86,label.length*size+34));
    box(x-b/2,y-size*.94,b,size*1.9,12,'#07132df2','#d6ecff50',1.5);
    text(label,x,y+1,size,color,'center',b-22);
  }
  function replayBar(p){
    const b=Math.min(w-2*pad,1090),x=cx-b/2;
    const y=h-bottom-(tall?228:144);
    box(x,y,b,h-bottom-y,24,fade(y,154,'#172f55f7','#06132afc'),'#92b8e688');
    const n=p.index+1, frac=p.length>1?p.index/(p.length-1):1;
    const a=x+164,d=b-200;
    text(p.ended?'回放结束':n+' / '+p.length,x+83,y+33,24,p.ended?yellow:blue,'center',128);
    box(a,y+28,d,10,5,'#435777');
    if(frac)box(a,y+28,d*frac,10,5,blue);
    box(a+d*frac-13,y+20,26,26,13,'#edffff',blue,3);
    register('seek','跳转到回合',a,y,d,65);
    const cell=(b-24)/(tall?3:7);
    const part=(pos,id,label,primary=false)=>button(id,label,x+12+(pos+.5)*cell,y+65,
      cell-10,61,primary,'',tall?24:23);
    part(0,'step:-1','上一回合');
    part(1,'toggle',p.playing?'暂停':p.ended?'重新播放':'播放',true);
    part(2,'step:1','下一回合');
    [.5,1,2].forEach((speed,i)=>{
      const m=x+12+cell*((tall?0:3)+(i+.5)*(tall?.6:.8));
      const yy=y+(tall?143:65),width=cell*(tall?.6:.8)-10;
      const active=speed===p.speed;
      box(m-width/2,yy,width,61,15,active?'#144a67':'#0b1933',active?blue:'#415c86');
      text(speed+'×',m,yy+31,24,active?blue:light);
      register('speed:'+speed,speed+'×',m-width/2,yy,width,65);
    });
    button('back','退出回放',x+b-12-cell*(tall?.6:.8),y+(tall?143:65),cell*(tall?1.2:1.6)-10,61,false,'',23);
  }
  function board(){
    const m=s.replay?.view||s.match;
    const r=m.result, show=m.stage==='show', before=m.start>s.now,hit=show&&s.progress>=.39;
    const late=!show&&!before&&s.now>=m.deadline;
    const players=m.players;
    arena.draw({page:'playing',players,prefs:s.prefs,result:show?r:null},unit,before?1:s.progress,backdrop);
    players.forEach((p,i)=>{
      // Show energy immediately but defer damage to the frame where the strike lands.
      if(show&&!hit&&r.hit===i){
        const old=r.kind==='poison'?{...p,life:r.previousLife,blocked:1}:{...p,life:p.life+1};
        badge(i,old);
      }else badge(i,p);
    });
    const y=top+(tall?136:15);
    text((s.replay?'回放 · ':'第 ')+String(m.round).padStart(2,'0')+' 回合',cx,y,25,s.replay?blue:'#fff','center',193,6,true);
    if(!before){
      const beat=show?2:s.now<m.start+(m.deadline-m.start)/2?0:1;
      for(let i=0;i<3;i++){
        const x=cx+(i-1)*64,active=beat===i,passed=i<beat;
        const rad=active?26:21;
        if(i<2)box(x+16,y+45,34,6,3,ink);
        box(x-rad,y+48-rad,rad*2,rad*2,rad,active?yellow:passed?blue:navy,'#fff',2);
        text(['1','2','出招'][i],x,y+48,i===2?16:23,active||passed?ink:'#fff','center',0,0,true);
      }
      if(!show){
        const length=late?m.limit-m.deadline:m.deadline-m.start;
        const left=Math.max(0,(late?m.limit:m.deadline)-s.now);
        box(cx-100,y+82,200,8,4,ink);
        box(cx-100,y+82,200*left/length,8,4,late?red:yellow);
      }
    }
    if(!s.replay)square('back',s.room?'退出对战':'暂停',s.room?'exit':'pause',w-pad-54,top+115,54);
    const by=s.replay?0:moves(m,players[0]);
    const mid=tall?h*.445:h*.455;
    let label;
    if(before) {
      text(Math.ceil((m.start-s.now)/1000),cx,mid,121,yellow,'center',0,16,true);
      label='双方已准备，听两拍后出招';
    } else if(show) {
      for(const i of [0,1])strip(Duel.moves[r.used[i]].name,w*(i?.76:.24),
          tall?h*(i?.205:.442):h*(i?.207:.26),22,135,i?red:blue);
      const outcomes={charge:'双双蓄能',guard:'双方防御',wait:'蓄能 +1',clash:'抵消！',block:'挡住了！',
        hit:'命中！',advantage:'强攻压制！',break:'破防！',poison:'蜂毒反噬！',counter:'洞 · 反击！',kick_ko:'一蹄踢飞！',kick_counter:'回头一蹄 · 反踢！',donkey_loss:'倔驴对撞吃亏！',needle_hit:'回春针 · 回血！'};
      if(r.kind==='block'&&r.used.includes(4))outcomes.block='蜂刺被挡！';
      if(r.kind==='block'&&r.used.includes(6))outcomes.block='洞 · 吸收！';
      if(r.kind==='block'&&r.used.includes(Duel.KICK)&&!r.used.includes(6))outcomes.block='一蹄被挡！';
      if(r.kind==='hit'&&r.used[r.leader]===4)outcomes.hit='蜂刺命中！';
      if(r.kind==='needle_hit')outcomes.needle_hit=r.intercepted?(r.healed===undefined?'截招 · 返能！':'截招 · 回血返能！'):(r.healed===undefined?'回春针 · 命中！':'回春针 · 回血！');
      if(hit)text(outcomes[r.kind],cx,tall?h*.32:h*.265,51,r.kind==='needle_hit'?'#9cffc3':r.kind==='counter'?blue:yellow,'center',w*.46,11,true);
      label=s.replay||s.room||r.winner>=0?'双方亮招':s.choice===null?'可预选下一招':'下轮 · '+Duel.moves[s.choice].name;
    } else if(late) {
      const done=s.choice!==null;
      const remaining=(Math.max(0,m.limit-s.now)/1000).toFixed(1);
      strip((done?'等待好友出招':'请尽快出招')+'   '+remaining+' 秒',cx,tall?h*.47:mid,25,w*.78,yellow);
      label=done?'已锁定 · '+Duel.moves[s.choice].name:'超时自动蓄能';
    } else {
      label=s.replay||s.choice===null?'选择招式，未选自动蓄能':'已选 · '+Duel.moves[s.choice].name+'   /   出招前可改选';
    }
    if(s.replay){
      replayBar(s.replay);
      message='回放 '+m.round+' / '+s.replay.length+(show?'，'+r.used.map(i=>Duel.moves[i].name).join(' / '):'')+
        (hit?'，'+r.kind:'')+(s.replay.ended?'，回放结束':'');
      return;
    }
    if(Duel.atRisk(players[0])&&!show)label='蜂刺再被挡将反噬  ·  '+(s.choice===null?'请选招':Duel.moves[s.choice].name);
    if(s.network)label='连接中断，正在重连…';
    if(s.tip)label=s.tip;
    strip(label,cx,by-44,tall?23:20,w-2*pad,s.network||s.tip||Duel.atRisk(players[0])?yellow:'#fff');
    message='第 '+m.round+' 回合，'+(late?(s.choice!==null?'等待好友出招，':'请尽快出招，'):'')+label+(hit?'，'+r.kind:'');
  }
  function ending(){
    const m=s.match,r=m.result,won=m.winner===0;
    const can=!s.room||s.room.seats[1];
    const mine=s.room?.seats[0];
    const replayable=s.recording?.rounds.length&&!mine?.ready;
    const d=(can?532:352)+(replayable?83:0);
    const {y}=modal(tall?568:540,d,won?'你赢了！':'惜败！');
    const reason={needle_hit:r?.healed===undefined?'回春针命中':'回春针命中并回血',kick_ko:'回头一蹄，直接踢飞！',kick_counter:'回头一蹄反踢获胜',donkey_loss:'倔驴同威力对撞吃亏',poison:'两次蜂刺被挡，蜂王中毒身亡',advantage:'熊战士同级强攻获胜',counter:'海洞吸收攻击并反击获胜',
      left:'好友已离开房间',offline:'连接中断超过 15 秒'}[m.reason];
    const life=m.players.map(p=>p.life);
    text(won?'VICTORY':'DEFEAT',cx,y+117,42,won?yellow:red,'center',0,5,true);
    text('第 '+m.round+' 回合    ·    剩余生命  '+life[0]+'  :  '+life[1],cx,y+170,22,light);
    text(reason||(r?Duel.moves[r.used[0]].name+'    VS    '+Duel.moves[r.used[1]].name:''),cx,y+217,24);
    if(can){
      if(s.room){
        const h=mine.hero;
        ids.forEach((k,i)=>{
          const x=cx-33.5+79*(i-(ids.length-1)/2);
          portrait(k,x,y+251,67,k===h,blue);
          if(!mine.ready)register('hero:'+k,'选择'+Duel.heroes[k].name,x,y+251,67,67);
        });
      }else text('调整节奏，试试另一种打法',cx,y+291,20,light);
      button(s.room?'ready':'solo',mine?.ready?'取消准备':s.room?.seats[1]?.ready?'好友已准备 · 再战':'再来一局',cx,y+349,388,66,!mine?.ready);
    }
    if(replayable)button('replay',s.recording.incomplete?'片段回放 · '+s.recording.rounds.length+' 回合':'观看回放',cx,y+d-176,388,62);
    button('home','返回主菜单',cx,y+d-93,388,58,false);
    message=(won?'胜利':'惜败')+' '+(reason||'')+' '+life.join(' : ');
  }
  function overlay(){
    if(s.overlay==='invite'){
      const {y}=modal(554,566,'邀请好友');
      text('房间号  '+s.room.code,cx,y+125,31,yellow);
      if(s.qr){
        const size=215;
        box(cx-size/2-10,y+154,size+20,size+20,16,'#fff');
        c.drawImage(s.qr,cx-size/2,y+164,size,size);
        text('同一 Wi-Fi 下，用手机浏览器扫码加入',cx,y+422,21,light);
      } else {
        text(host.local?'本机试玩':'邀请链接已准备好',cx,y+235,31,blue);
        lines(host.local?'可点「打开对手窗口」体验两方视角。要和同一 Wi-Fi 下的好友玩，请双击「同网好友试玩.cmd」。':'把房间号或邀请链接发给好友，对方打开后即可加入。',cx-204,y+300,21,408,1.6);
      }
      button('copy','复制邀请链接',cx,y+458,386,66,true,'share');
    }else if(s.overlay==='offline'){
      const {y}=modal(566,440,'好友对战');
      text('微信小游戏',cx,y+129,26,blue);
      text('打开同一体验版，创建或加入六位房间号',cx,y+173,21,light);
      text('局域网试玩',cx,y+238,26,yellow);
      text('在电脑上双击「同网好友试玩.cmd」',cx,y+282,21,light);
      button('close','知道了',cx,y+340,340,66,true);
    }else if(s.overlay==='settings'){
      const {y}=modal(570,host.fullscreen?584:497,'游戏设置');
      const label={clap:'拍手',bell:'钟声',none:'关闭'}[s.prefs.cue];
      button('pace','人机节奏 · 每拍 '+s.prefs.pace/1000+' 秒',cx,y+107,460,68);
      button('cue','提示音 · '+label,cx,y+199,460,68);
      button('motion','动态效果 · '+(s.prefs.motion==='full'?'开':'减弱'),cx,y+291,460,68);
      button('volume:-5','−',cx-186,y+383,88,68);
      text('音量  '+s.prefs.volume+'%',cx,y+419,29,blue);
      button('volume:5','+',cx+186,y+383,88,68);
      if(host.fullscreen)button('full','切换全屏',cx,y+475,460,68);
    }else if(s.overlay==='help'){
      const {x,y}=modal(tall?609:700,700,'玩法说明');
      const notes=['听两拍选招，第三拍同时亮招。对方生命归零就赢。',
        '好友对战有 3 秒选招，未选最多再等 3 秒，超时蓄能。',
        '加时后已选的招式锁定，另一方选好就出招。'];
      notes.forEach((str,i)=>text(str,cx,y+110+32*i,20,light,'center',tall?545:633));
      const actions=['蓄能 +1，可一直积攒','防御免费，挡住普攻和蜂刺','普攻消耗 1 点，造成 1 点伤害','破防消耗 3 点，螳螂只要 2 点','蜂刺开局两次，没被挡返次数；被洞吸收不计反噬',
        '海洞 F 破防耗 3 点；Q 洞前两次免费，之后耗 1 点',
        '倔驴掉两血解锁 Q；反打普攻或蜂刺有 50% 秒杀',
        '回春针耗 2 点，满血可用；截熊普攻和破防返 1 点'];
      actions.forEach((str,i)=>{
        skill(i===7?10:i===6?9:i===5?8:i,x+42,y+205+i*45,38);
        text(str,x+107,y+224+i*45,21,'#fff','left',460);
      });
      const b=tall?246:277;
      button('cue','提示音 · '+({clap:'拍手',bell:'钟声',none:'关闭'}[s.prefs.cue]),cx-b/2-9,y+613,b,60);
      button('motion',s.prefs.motion==='full'?'动态效果 · 开':'动态效果 · 减弱',cx+b/2+9,y+613,b,60);
    } else if(s.overlay==='quit'||s.overlay==='pause'){
      const online=s.overlay==='quit';
      const {y}=modal(527,online?392:478,online?'退出本局？':'已暂停');
      text(online?'对战仍在进行，退出本局将判负':'准备好后继续这一拍',cx,y+126,22,light);
      button('close','继续对战',cx,y+175,364,70,true);
      if(!online)button('settings','游戏设置',cx,y+266,364,62);
      button('home',online?'认输离开':'返回主菜单',cx,y+(online?271:352),364,62);
    }
  }
  return function draw(t) {
    ({w,h,tall,pad}=s);cx=w/2;cy=h/2;unit=t;
    top=Math.max(tall?22:18,s.top+8);
    bottom=Math.max(tall?27:23,s.bottom+14);
    s.buttons=[];message='';
    if(s.screen==='play'||s.screen==='end'||s.replay){
      if(s.screen==='play'||s.replay)board();
      else {
        arena.draw({page:'end',prefs:s.prefs,players:s.match.players,result:s.match.result},unit,1,backdrop);
        ending();
      }
    } else {
      menu();
      if(s.screen==='friends'||s.screen==='code')lobby();
      if(s.room)message='房间号 '+s.room.code+'，'+(s.room.seats[1]?'好友已加入':'等待好友');
    }
    if(s.overlay)overlay();
    if(s.screen!=='play'&&(s.tip||s.network)){
      strip(s.tip||'连接中断，正在重连…',cx,h-45,21,w-44,yellow);
      message=s.tip||'重连';
    }
    host.surface(s.overlay||s.screen,s.buttons,w,h,message,s.replay);
  };
}
if(typeof module!=='undefined')module.exports=createView;
