(async()=>{
const report=data=>__TAURI__.core.invoke('host',{op:'report',data});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
await Promise.all(Object.values(poseSets));
for(const id of ['blond','gold']){
 receive('update',['character',id]);
 receive('update',['keyNames',true]);
 await wait(600);
 const canvas=currentActor.querySelector('canvas');
 const hash=()=>{
 const data=canvas.getContext('2d').getImageData(0,0,720,720).data;
 let count=0,total=0;
 for(let i=3;i<data.length;i+=4){if(data[i])count++;total+=data[i-2]}
 if(count<25000||count>500000)throw Error('alpha '+count);
 return [count,total];
 };
 const idle=hash();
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
await report('settings');await wait(850);await report('check');await wait(800);
receive('update',['preview-water']);await wait(900);
await report('confirm');
if(innerWidth!==256||currentCharacter!=='blond')throw Error('sync');
await report('PASS');
}catch(e){await report(String(e)+e.stack);await report('FAIL')}
})();
