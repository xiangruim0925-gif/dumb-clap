'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const project=path.resolve(root,'..');
const read=(file,encoding='utf8')=>fs.readFileSync(path.join(root,file),encoding);
const files={};
for(const id of require('../src/mini').resources){
  const modern=/^(hole|donkey|medic)(?:-|$)/.test(id);
  const name='assets/'+id+(modern?'.webp':'.png');
  const source=fs.existsSync(path.join(root,name))?path.join(root,name):path.join(project,name);
  files[id]='data:image/'+(modern?'webp':'png')+';base64,'+fs.readFileSync(source).toString('base64');
}
const html=read('index.html')
  .replace(/  <link rel="icon".*>\r?\n/,'')
  .replace('src="assets/logo.png"','id="loadingLogo"')
  .replace(/<script src="(src\/[\w-]+\.js)"><\/script>/g,(_,file)=>
    '<script>\n'+read(file).replace(/<\/script/gi,'<\\/script')+'\n</script>')
  .replace('  <script>',()=>'<script>\nwindow.clapArt='+JSON.stringify(files)+
    ';\ndocument.getElementById("loadingLogo").src=window.clapArt.logo;\n</script>\n  <script>');
if(/<(?:script|img|link)\s+(?:src|href)=/.test(html)||!html.includes('window.clapArt='))throw Error('Incomplete bundle');
fs.writeFileSync(path.join(root,'dist.html'),html);
console.log('Built web game',Buffer.byteLength(html),'bytes');
