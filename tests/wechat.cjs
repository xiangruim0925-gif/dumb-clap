'use strict';
// Smoke-test the packaged commonJS entry + wx adapter inside a canvas harness.
// This is not a substitute for WeChat DevTools, or a WeChat device test.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const dir=path.join(__dirname,'..','wechat','game');
const sheets=require('../wechat/game/src/images');
const loadImage=require('../wechat/game/art');
const host=require('../scripts/play.cjs').service();
(async()=>{
  // Emulate a device which rejects inline images, including the file fallback.
  const cache=new Map();
  const fileOnly={
    env:{USER_DATA_PATH:'wxfile://usr'},
    getFileSystemManager(){return {writeFileSync(file,data,encoding){
      assert.equal(encoding,'base64');
      cache.set(file,data);
    }};},
    createImage(){return {width:320,height:320,set src(url){
      if(cache.has(url)){this.path=url;this.onload();}else this.onerror();
    }};}
  };
  assert.equal(Object.keys(sheets).length,13);
  for(const key of Object.keys(sheets)){
    const uri=sheets[key]();
    assert.match(uri,/^data:image\/(jpeg|png);base64,/);
    const image=await loadImage(fileOnly,key);
    assert.equal(cache.get(image.path),uri.split(',')[1]);
  }
  assert.equal(cache.size,13);
  // An unsupported image decoder should give a useful, non-sensitive error
  // instead of leaving the phone indefinitely on the loading screen.
  const bootMessages=[];
  let spinner=false;
  const broken={
    createCanvas:()=>({}), getDeviceInfo:()=>({platform:'ios'}), getLaunchOptionsSync:()=>({}),
    onTouchStart(){},onWindowResize(){},onShow(){},onHide(){},
    showLoading(){spinner=true;},hideLoading(){spinner=false;},
    createImage(){return {set src(url){this.onerror();}};},
    getFileSystemManager(){throw Error('private device path');},
    showModal({content}){bootMessages.push(content);}
  };
  const entry=fs.readFileSync(path.join(dir,'game.js'),'utf8');
  const localRequire=name=>name==='./src/environment'?'':require(path.join(dir,name));
  new Function('wx','require',entry)(broken,localRequire);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(spinner,false);
  assert.equal(bootMessages.length,1);
  assert.match(bootMessages[0],/图片解码 · queen/);
  assert.doesNotMatch(bootMessages[0],/private device path/);
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const url=await host.listen('127.0.0.1',0);
    const page=await browser.newPage({viewport:{width:844,height:390}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/assets/**',r=>{errors.push('external resource');return r.abort();});
    await page.route('**/mock',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>'}));
    await page.goto(url+'/mock');
    // The simulator fixture must never contact a developer's real cloud.
    const modules={'./src/environment':'module.exports="";'};
    for(const name of ['src/duel','src/replay','src/arena','src/audio','src/mini-view','src/mini','src/images',
      ...Object.keys(sheets).map(k=>'src/art-'+k),'art','game']){
      modules['./'+name]=fs.readFileSync(path.join(dir,name+'.js'),'utf8');
    }
    await page.evaluate(({modules,url})=>{
      const storage={};
      window.stats={loads:0,labels:[],errors:[],shared:'',connected:false};
      const labels=stats.labels;
      const ctx=document.querySelector('canvas').getContext('2d');
      const fill=ctx.fillText.bind(ctx);
      ctx.fillText=(v,...args)=>{labels.push(String(v));if(labels.length>130)labels.shift();fill(v,...args);};
      const wx={
        createCanvas:()=>ctx.canvas,
        getDeviceInfo:()=>({platform:'devtools'}),
        getWindowInfo:()=>({windowWidth:innerWidth,windowHeight:innerHeight,pixelRatio:1.5,safeArea:{top:0,right:innerWidth-32,bottom:innerHeight-11,left:32}}),
        getMenuButtonBoundingClientRect:()=>({bottom:38}),
        getLaunchOptionsSync:()=>({query:{}}),
        getStorageSync:k=>storage[k],setStorageSync:(k,v)=>{storage[k]=v;},removeStorageSync:k=>delete storage[k],
        createImage:()=>{stats.loads++;return new Image();},createWebAudioContext:()=>new AudioContext(),
        onHide:()=>{},onShow:()=>{},onTouchStart:fn=>window.touch=fn,onTouchMove:fn=>window.drag=fn,onWindowResize:()=>{},
        shareAppMessage:opts=>stats.shared=opts.query,showModal:opts=>stats.errors.push(opts.content),
        request:async opts=>{
          const r=await fetch(url+'/api',{method:'POST',headers:opts.header,body:JSON.stringify(opts.data)});
          const data=await r.json();
          stats.connected=!!data.code;
          opts.success({data,statusCode:r.status});
        }
      };
      const require=name=>{
        const m={exports:{}};
        const resolve=id=>require(name.startsWith('./src/')?id.replace(/^\.\//,'./src/'):id);
        new Function('require','module','wx',modules[name])(resolve,m,wx);
        return m.exports;
      };
      require('./game');
    },{url,modules});
    page.setDefaultTimeout(5000);
    const press=(x,y)=>page.evaluate(([clientX,clientY])=>touch({touches:[{clientX,clientY}]}),[x,y]);
    const check=label=>page.waitForFunction(t=>stats.labels.includes(t),label);
    await check('好友对战');
    assert.equal(await page.evaluate(()=>stats.loads),13);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/wechat-test.png'});
    await press(422,259);await check('第 01 回合');
    await page.waitForTimeout(510);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/wechat-solo.png'});
    await press(795,87);await check('已暂停');
    await press(422,270);await check('人机练习');
    // Two blocked stings, then exercise the actual packaged touch controls.
    await page.evaluate(()=>{Math.random=()=>.99;stats.labels.length=0;});
    await press(422,259);await check('第 01 回合');
    await press(638,345);await check('蜂刺被挡！');
    await check('第 02 回合');await press(638,345);await check('观看回放');
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/wechat-end.png'});
    await press(422,283);await check('回放 · 01 回合');
    await press(340,302);
    await page.evaluate(()=>drag({touches:[{clientX:720,clientY:302}]}));
    await check('回放 · 02 回合');await check('播放');
    await press(295,337);await check('回放结束');
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/wechat-replay.png'});
    await page.evaluate(()=>stats.labels.length=0);
    await press(640,336);await check('观看回放');
    await press(422,329);await check('人机练习');
    // Dragon on touch: charge, then redirect the next charge on the F slot.
    await page.evaluate(()=>{Math.random=()=>0;stats.labels.length=0;});
    await press(230,295);await check('敖饼');
    await press(422,259);await check('第 01 回合');
    await press(260,344);await check('第 02 回合');
    await press(585,342);await check('海汐夺能！');await check('海汐 · 1 能量');
    await press(795,87);await check('已暂停');
    await press(422,270);await check('人机练习');
    await press(422,212);await check('创建房间');
    await press(422,199);await check('邀请好友');
    await press(422,235);
    assert.match(await page.evaluate(()=>stats.shared),/^room=\d{6}$/);
    assert.ok(await page.evaluate(()=>stats.connected));
    assert.deepEqual(await page.evaluate(()=>stats.errors),[]);
    assert.deepEqual(errors,[]);
    console.log('Packaged WeChat entry: 13 embedded images, file fallback, canvas, touch, solo, replay, lobby and invite passed.');
  }finally{host.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
