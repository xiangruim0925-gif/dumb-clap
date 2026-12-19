'use strict';
const startMini=require('./src/mini');
const Duel=require('./src/duel');
const Replay=require('./src/replay');
const Arena=require('./src/arena');
const AudioKit=require('./src/audio');
const createView=require('./src/mini-view');
const loadImage=require('./art');
const env=require('./src/environment');
// Local preview server on the same computer as the simulator. Never send a
// real player's session to localhost on their phone.
const api='http://127.0.0.1:8736/api';
const canvas=wx.createCanvas();
const device=wx.getDeviceInfo?wx.getDeviceInfo():wx.getSystemInfoSync();
const simulator=device.platform==='devtools';
const incoming=wx.getLaunchOptionsSync()?.query?.room;
let cloudReady=false;
function cloudFailure(error){
  // The simulator sometimes wraps a more specific WeChat error in code -1.
  // Never print the raw message, which can include account or request data.
  const message=String(error?.message||'')+' '+String(error?.errMsg||'');
  const code=String(message.match(/errCode\s*[:=]\s*(-\d{5,7})\b/i)?.[1]??error?.errCode??error?.code??'');
  if(code==='-601034')return simulator?'请先开通微信云开发（-601034）':'好友房暂未开放，可先玩人机练习';
  if(simulator&&/^-?\d{1,7}$/.test(code))return '微信云端连接失败（'+code+'）';
  return '微信云端连接失败，请稍后重试';
}
async function send(request){
  if(env){
    if(!wx.cloud?.init)return {error:'当前微信版本不支持云开发，请更新微信'};
    // The cloud function uses the caller's verified WeChat context.
    const data={roster:5};
    for(const key of ['op','code','hero','move','round','match','seq','ready']){
      if(request[key]!==undefined)data[key]=request[key];
    }
    try {
      if(!cloudReady){
        wx.cloud.init({env,traceUser:false});
        cloudReady=true;
      }
      const {result}=await wx.cloud.callFunction({name:'friendRoom',data});
      return result;
    } catch(error) {
      if(request.op==='create'||request.op==='join')return {error:cloudFailure(error)};
      throw error;
    }
  }
  if(!simulator)return {error:'好友房尚未连接云端，可先玩人机练习'};
  return new Promise((resolve,reject)=>{
    wx.request({url:api,method:'POST',data:request,timeout:2800,header:{'content-type':'application/json'},
      success:r=>r.statusCode===200?resolve(r.data):reject(new Error('房间服务不可用')),fail:reject});
  });
}
function randomId(){
  const bytes=new Uint8Array(16);
  for(let i=0;i<16;i++)bytes[i]=Math.floor(Math.random()*256);
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
const host={
  canvas,incoming,clock:()=>Date.now(),
  requestFrame:fn=>typeof requestAnimationFrame==='function'?requestAnimationFrame(fn):setTimeout(fn,16),
  newId:randomId,
  makeAudio:()=>wx.createWebAudioContext(),
  imageConcurrency:2,
  image:async key=>{
    try{return await loadImage(wx,key);}
    catch{throw Object.assign(new Error('art'),{sheet:key});}
  },
  save:(key,val)=>{
    const k='clap-'+key+(key==='seat'&&env?'-'+env:'');
    try {
      if(val===null)wx.removeStorageSync(k);
      else if(val!==undefined)wx.setStorageSync(k,val);
      return wx.getStorageSync(k)||null;
    } catch {return null;}
  },
  size:()=>{
    const i=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();
    const {windowWidth:width,windowHeight:height,pixelRatio:ratio,safeArea:a}=i;
    // Some game runtimes draw a capsule without reporting its bounds.
    const rect=wx.getMenuButtonBoundingClientRect?.();
    const left=a?.left||0,right=a?Math.max(0,width-a.right):0;
    const edge=rect?.left>0 && rect.left<width?width-rect.left:Math.max(102,right+86);
    // Registered games show a second “更多游戏” pill to the left of the system
    // capsule, even while the API only reports the smaller permanent control.
    const discovery=width>height?Math.min(92,width*.12):0;
    const menu=Math.max(0,edge+discovery+8-Math.max(left,right));
    return {width,height,ratio,top:a?.top||0,menu,left,right,
      bottom:a?Math.max(0,height-a.bottom):0};
  },
  share:code=>wx.shareAppMessage({title:'来暮光城和我对战 · 房间 '+code,query:'room='+code}),
  send,cloud:!!env,
  surface:()=>{},remember:()=>{}
};
function hideLoading(){
  try{wx.hideLoading?.();}catch{}
}
function startupFailed(error){
  hideLoading();
  // Keep account details, device paths and raw platform errors off screen.
  const sheet=error?.sheet;
  const step=sheet?'图片解码 · '+sheet:'画面初始化';
  wx.showModal({title:'启动未完成',content:'请重新打开小游戏。若仍无法进入，请反馈「'+step+'」。',showCancel:false});
}
try{wx.showLoading?.({title:'正在进入暮光城'});}catch{}
try{
  const game=startMini(host,Duel,Arena,AudioKit,createView,Replay);
  game.ready.then(hideLoading,startupFailed);
  wx.onTouchStart(e=>{
    const point=e.touches[0];
    if(point)game.touch(point.clientX,point.clientY);
  });
  wx.onTouchMove?.(e=>{
    const p=e.touches[0];
    if(p)game.touch(p.clientX,p.clientY,true);
  });
  wx.onWindowResize(game.resize);
  wx.onHide(game.hide);
  wx.onShow(e=>game.show(e?.query?.room));
}catch(error){startupFailed(error);}
