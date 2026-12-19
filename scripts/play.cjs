'use strict';
// Private, dependency-free preview. Serve only the game, never the project directory.
const http=require('node:http');
const os=require('node:os');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const rooms=require('../src/room');
const {renderSVG}=require('./vendor/uqr.cjs'); // uqr 0.1.3, MIT
const root=path.resolve(__dirname,'..');
const files=['index.html','src/duel.js','src/replay.js','src/arena.js','src/audio.js','src/mini.js','src/mini-view.js','src/online-config.js','src/web-host.js'];
const assets=new Set(require('../src/mini').resources.map(k=>'/assets/'+k+'.png'));
const hostIP=()=>Object.entries(os.networkInterfaces())
  .filter(([name])=>!/virtual|tailscale|vethernet|meta|vmware|docker|wsl|vpn|tunnel/i.test(name))
  .flatMap(([,list])=>list).find(n=>!n.internal && n.family==='IPv4' &&
    /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(n.address))?.address;

function service() {
  const games=new Map();
  const servers=[];
  let invite='';
  function action(input) {
    const now=Date.now();
    if(!input || typeof input.id!=='string'||!/^[a-f0-9]{32}$/.test(input.id))return {error:'连接信息有误'};
    const {id,op,code}=input;
    if(op==='create') {
      for(const [k,g] of games) if(now-g.updated>rooms.TIME.ttl)games.delete(k);
      if(games.size>=128)return {error:'房间已满，请稍后再试'};
      let number;
      do number=String(crypto.randomInt(100000,1000000)); while(games.has(number));
      const game=rooms.create(number,id,input.hero,now);
      games.set(number,game);
      return rooms.act(game,id,input,now);
    }
    const game=games.get(code);
    const result=rooms.act(game,id,input,now);
    if(game && game.seats.every(p=>!p))games.delete(code);
    return result;
  }
  function listen(address,port) {
    return new Promise((resolve,reject)=>{
      const server=http.createServer(async(req,res)=>{
        res.setHeader('X-Content-Type-Options','nosniff');
        res.setHeader('Cache-Control','no-store');
        const send=(status,data='',type='text/plain')=>{
          res.writeHead(status,{'Content-Type':type+'; charset=utf-8'});res.end(data);
        };
        try {
          const host=req.headers.host;
          const local=address+':'+server.address().port;
          if(host!==local && !(address==='127.0.0.1' && host==='localhost:'+server.address().port)) return send(403);
          const url=new URL(req.url,'http://'+host);
          if(req.method==='POST' && url.pathname==='/api') {
            if((req.headers.origin && req.headers.origin!=='http://'+host) ||
              !req.headers['content-type']?.startsWith('application/json')) return send(403);
            let body='';
            for await(const part of req) {body+=part; if(body.length>1024)return send(413);}
            const output=action(JSON.parse(body));
            if(output.code) output.invite=invite||'http://'+host;
            return send(200,JSON.stringify(output),'application/json');
          }
          if(req.method!=='GET')return send(405);
          const number=url.searchParams.get('room');
          if(url.pathname==='/qr' && invite && /^[1-9]\d{5}$/.test(number) && games.has(number))
            return send(200,renderSVG(invite+'/?room='+number,{pixelSize:9,border:4}),'image/svg+xml');
          const file=['/','/preview.html'].includes(url.pathname)?'index.html':url.pathname.slice(1);
          if(!files.includes(file)&&!assets.has(url.pathname))return send(404);
          const type=file.endsWith('.png')?'image/png':file.endsWith('.js')?'application/javascript':'text/html';
          const contents=await fs.promises.readFile(path.join(root,file));
          send(200,file==='index.html'?contents.toString().replace('<main ','<main data-rooms="local" '):contents,type);
        } catch { if(!res.headersSent) send(400); }
      });
      server.once('error',reject);
      server.listen(port,address,()=>{
        servers.push(server);
        const url='http://'+address+':'+server.address().port;
        if(address!=='127.0.0.1')invite=url;
        resolve(url);
      });
    });
  }
  return {listen,close(){for(const server of servers)server.close();}};
}
module.exports={service};
if(require.main===module) (async()=>{
  const lan=process.argv.includes('--lan');
  const self=service();
  const port=lan?8737:8736;
  const url='http://127.0.0.1:'+port;
  try {
    await self.listen('127.0.0.1',port);
    if(lan) {
      const addr=hostIP();
      if(!addr)throw Error('没有找到家庭网络，请先连上 Wi-Fi 或网线。');
      console.log('同一局域网内用手机浏览器打开 '+await self.listen(addr,port));
    }
    console.log('dumb clap  '+ url+'  关闭窗口可结束试玩。');
  } catch(e) {
    self.close();
    if(e.code!=='EADDRINUSE')throw e;
    const check=await fetch(url,{signal:AbortSignal.timeout(1600)});
    if(!(await check.text()).includes('dumb-clap-preview'))throw Error('试玩端口被占用，请关闭占用端口的程序后再试。');
  }
  if(process.argv.includes('--open')&&process.platform==='win32')
    spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,detached:true,stdio:'ignore'}).unref();
})().catch(e=>{console.error(e.message);process.exitCode=1;});
