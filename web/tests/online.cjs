'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {handle}=require('../src/cloud-room');
const {setup}=require('./supabase-memory.cjs');
const root=path.resolve(__dirname,'..');
const files=['index.html','src/duel.js','src/replay.js','src/arena.js','src/audio.js','src/mini.js','src/mini-view.js','src/online-config.js','src/web-host.js'];
const assets=new Set(require('../src/mini').resources.map(k=>'/assets/'+k+(/^(hole|donkey|medic)/.test(k)?'.webp':'.png')));
const anonKey='test-anon-key-for-supabase-cloud-rooms';

(async()=>{
  const cloud=setup();
  const server=http.createServer(async(req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    const file=pathname==='/'?'index.html':pathname.slice(1);
    if(!files.includes(file)&&!assets.has(pathname)){res.writeHead(404);res.end();return;}
    const type=file.endsWith('.png')?'image/png':file.endsWith('.webp')?'image/webp':file.endsWith('.js')?'application/javascript':'text/html';
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});
    let source=path.join(root,file);
    if(!fs.existsSync(source)&&pathname.startsWith('/assets/'))source=path.resolve(root,'..',file);
    res.end(await fs.promises.readFile(source));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true});
  const errors=[];
  async function page(viewport) {
    const p=await browser.newPage({viewport});
    p.setDefaultTimeout(20000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/src/online-config.js',route=>route.fulfill({contentType:'application/javascript',
      body:`window.CLAP_SUPABASE=${JSON.stringify({url:'https://test.supabase.co',anonKey,functionName:'friend-room-v2'})};`}));
    await p.route('https://test.supabase.co/functions/v1/friend-room-v2',async route=>{
      assert.equal(route.request().headers()['apikey'],anonKey);
      const result=await handle(cloud.table,route.request().postDataJSON());
      await route.fulfill({status:200,contentType:'application/json',
        headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(result)});
    });
    return p;
  }
  const click=(p,name)=>p.getByRole('button',{name,exact:true}).click();
  const wait=(p,screen)=>p.waitForSelector('main[data-screen='+screen+']');
  const status=(p,text)=>p.waitForFunction(t=>document.querySelector('#status').textContent.includes(t),text);
  try {
    const a=await page({width:1440,height:810});
    await a.goto(url);await wait(a,'home');
    await click(a,'好友对战');await click(a,'创建房间');await wait(a,'room');
    const code=new URL(a.url()).searchParams.get('room');
    assert.match(code,/^[1-9]\d{5}$/);
    const b=await page({width:390,height:844});
    await b.goto(url+'/?room='+code);await wait(b,'room');
    await click(b,'选择熊战士');
    await status(a,'好友已加入');
    await click(a,'准备');await click(b,'准备');
    await Promise.all([wait(a,'play'),wait(b,'play')]);
    await click(a,'蜂刺');await click(b,'防御');
    await status(a,'block');await status(b,'block');
    await status(a,'第 2 回合');
    await b.reload();await wait(b,'play');
    await a.keyboard.press('q');await b.keyboard.press('s');
    await Promise.all([wait(a,'end'),wait(b,'end')]);
    await status(a,'惜败');await status(b,'胜利');
    assert.deepEqual(errors,[]);
    console.log('Static web client and Supabase cloud transport: invite, join, refresh, private moves and poison passed.');
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
