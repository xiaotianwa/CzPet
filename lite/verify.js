(async()=>{
const report=data=>__TAURI__.core.invoke('host',{op:'report',data});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
await Promise.all(Object.values(poseSets));
for(const id of ['blond','gold']){
 receive('update',['character',id]);
 receive('update',['keyNames',true]);
 await wait(600);
 for(let retry=0;retry<15&&behavior.clip?.name!=='hello';retry++)await wait(70);
 if(behavior.clip?.name!=='hello'||currentCharacter!==id)throw Error('missing entrance '+id);
 await report('entrance '+id);
 await wait(Math.max(0,900-(performance.now()-behavior.clip.start)));
 const canvas=currentActor.querySelector('canvas');
 const hash=()=>{
 const data=canvas.getContext('2d').getImageData(0,0,720,720).data;
 let count=0,total=0;
 for(let i=3;i<data.length;i+=4){if(data[i])count++;total+=data[i-2]}
 if(count<25000||count>500000)throw Error('alpha '+count);
 return [count,total];
 };
 const standing=hash();
 await wait(1510);
 const idle=hash();
 if(String(standing)===String(idle))throw Error('entry did not move');
 receive('update',['preview-walk']);
 await wait(1780);
 const walk=hash();
 if(String(walk)===String(idle)||walk[0]>=idle[0]*.8)throw Error('stroll '+id+' '+walk);
 await report('walk '+id);
 receive('feed');receive('activity',{type:'mouse-up',button:1});await wait(480);
 if(behavior.clip?.name!=='feed'||String(hash())===String(idle))throw Error('feed');
 await report('feed '+id);
 receive('activity',{type:'key-down',slot:30,held:[30]});
 await wait(140);
 const type=hash();
 if(!state.taps.some(t=>t.project)||String(type)===String(idle))throw Error('projection');
 receive('activity',{type:'key-up',slot:30,held:[]});
 receive('activity',{type:'mouse-move',nx:.2,ny:-.1,gazeX:0,gazeY:0});
 await wait(150);const mouse=hash();
 const width=innerWidth;
 receive('track',{x:500,y:400});petApi.beginDrag();receive('track',{x:420,y:310});
 await wait(350);const carry=hash();
 if(!dragging||innerWidth!==width)throw Error('drag');
 petApi.endDrag();
 await report({id,idle,type,mouse,carry,webgl:!!drawSurface,width});
}
await report({frame:await compareFrames()});
let notesOk=false;
const receiveOriginal=window.receive;
window.receive=(action,data)=>action==='verified'?(notesOk=data==='notes-ok'):receiveOriginal(action,data);
await report('extras');await wait(1100);await report('test-extras');
for(let i=0;i<50&&!notesOk;i++)await wait(100);
if(!notesOk)throw Error('extras failed');
await wait(1300);await report('check-extras');
let pinOk=false;
window.receive=(action,data)=>action==='verified'?(pinOk=data==='pin-ok'):receiveOriginal(action,data);
await report('tools');await wait(1150);await report('tools-test');await wait(2400);await report('test-pin');
for(let i=0;i<45&&!pinOk;i++)await wait(100);
if(!pinOk)throw Error('pin failed');
window.receive=receiveOriginal;
await report('settings');await wait(1050);await report('popup-check');await wait(1000);
let previewOk=false;
window.receive=(action,data)=>action==='verified'?(previewOk=data==='preview-ok'):receiveOriginal(action,data);
await report('walk-check');
for(let i=0;i<65&&!previewOk;i++)await wait(100);
if(!previewOk)throw Error('preview failed');
window.receive=receiveOriginal;
await report('check');await wait(800);
receive('update',['preview-water']);await wait(900);
await report('confirm');
if(innerWidth!==256||currentCharacter!=='blond')throw Error('sync');
await report('PASS');
}catch(e){await report(String(e)+e.stack);await report('FAIL')}
})();
