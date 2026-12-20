const fs=require('node:fs');
process.chdir(__dirname);
const read=p=>fs.readFileSync(p,'utf8');
const write=(p,s)=>fs.writeFileSync('web/'+p,s);
// Only reset the generated frontend, never a caller's working directory.
const generated=require('node:path').resolve(__dirname,'web');
if(fs.existsSync(generated)){
  if(fs.lstatSync(generated).isSymbolicLink()||!fs.existsSync('web/shared.js'))throw Error('Unexpected web directory');
  fs.rmSync(generated,{recursive:true});
}
for(const folder of ['renderer','installer']){
  fs.cpSync('../'+folder,'web/'+folder,{recursive:true,filter:p=>!p.endsWith('.cjs')});
}
for(const name of ['characters/blond-side','characters/gold-side','characters/blond-front','characters/gold-front','characters/blond-poses',
  'characters/gold-contact-poses','expressions/blond-base','expressions/blond-detail','expressions/gold']){
  fs.cpSync('../assets/'+name+'.png','web/assets/'+name+'.png');
}
for(const name of ['app','support'])fs.cpSync('brand/'+name+'.png','web/assets/brand/'+name+'.png');
write('renderer/about.css',read('about.css'));
write('renderer/about.js',read('about.js').replace('__VERSION__',require('./tauri.conf.json').version));
const shared=['preferences','drag','reminders'].map(id=>{
  const src=read('../electron/'+id+'.cjs').replace(/^const (fs|path)=require.*$/gm,'');
  return '(()=>{const module={};\n'+src+'\nreturn module.exports})()';
});
write('shared.js','window.shared=['+shared.join(',\n')+'];');
write('bridge.js',read('bridge.js'));
for(const [page,script] of [['renderer/index','app'],['renderer/settings','settings'],['installer/index','ui'],['renderer/reminder','reminder'],['renderer/extras','extras'],['renderer/desk','desk'],['renderer/snip','snip'],['renderer/popup','popup']]){
  const file=page+'.html';
  const api=page==='renderer/settings'?' https://api.github.com/repos/xiaotianwa/CzPet/releases/latest':'';
  const html=read('../'+file).replace("default-src 'self'", "default-src 'self'; connect-src 'self' ipc: http://ipc.localhost"+api);
  const tags='<script src="../renderer/stroll.js"></script><script src="../shared.js"></script><script src="../bridge.js"></script>';
  const out=html.replace('<script src="./poses.js">','<script src="./profile.js"></script><script src="./poses.js">').replace(/<script src="(\.\/)?(keyboard|settings|ui|reminder|extras|desk|snip|popup)\.js">/,tags+'$&')
    .replace('../assets/brand/app.svg','../assets/brand/app.png')
    .replace('<script src="settings.js">','<script src="about.js"></script><script src="settings.js">')
    .replace('</head>','<link rel="stylesheet" href="../renderer/about.css"></head>')
    .replace('<title>陈泽桌宠','<title>陈泽桌宠轻量版');
  if(!out.includes(tags))throw Error(file);
  write(file,out);
}
const walk=read('../renderer/index.html')
 .replace(/<main[^]*?<\/main>/,'<canvas width="1080" height="440"></canvas><script src="stroll.js"></script>')
 .replace('./styles.css','./walk.css')
 .replace('./app.js','./walk.js')
 .replace('<script src="./poses.js">','<script src="./profile.js"></script><script src="./poses.js">');
write('renderer/walk.html',walk);
fs.writeFileSync('slots.json',JSON.stringify(require('../renderer/keyboard.js').caps.map(k=>k.code)));


