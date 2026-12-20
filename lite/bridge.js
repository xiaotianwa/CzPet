(()=>{
let pending=Promise.resolve();
function call(op,data=null){
  const next=pending.then(()=>window.__TAURI__.core.invoke('host',{op,data}));
  pending=next.catch(e=>console.error(op,e));
  return next;
}
const page=location.pathname.split('/').pop();
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('mousedown',e=>{
  if(!e.button&&e.target.closest('header,.brand')&&!e.target.closest('button'))call('move');
});
if(location.pathname.includes('/installer/')){
  window.setup={info:()=>call('info'),choose:()=>call('choose'),close:()=>call('close'),
    start:()=>call('start'),install:v=>call('install',v).catch(error=>({error:String(error)})),
    onProgress:cb=>window.progress=cb};
  return;
}
if(['extras.html','desk.html','snip.html','popup.html'].includes(page)){window.native=call;return}
if(page==='reminder.html'){window.onload=async()=>{
  if(new URLSearchParams(location.search).get('kind')?.startsWith('talk-')){
    const msg=await call('talkText');
    const label=document.querySelector('strong');
    if(msg)label.textContent=msg.endsWith('\n')?msg.trimEnd()+label.textContent:msg;
  }
  if(new URLSearchParams(location.search).get('kind')==='note'){
    const msg=await call('noteText');
    document.body.classList.add('note');
    document.querySelector('img').remove();
    document.querySelector('strong').textContent=msg;
  }
  call('show');
};return}
if(page==='settings.html'){
  window.center={read:()=>call('read'),onState:cb=>window.syncState=cb,
    releases:()=>call('releases'),
    update:(k,v)=>call('forward',[k,v]),action:a=>call('action',a)};
  window.addEventListener('focus',()=>call('read').then(window.syncState));
  return;
}
const [{defaults,normalize,snapBounds},{beginDrag,moveDrag,fitBounds,petSize},{createSchedule,placeBubble}]=shared;
const cb={},p={...defaults};
let drag,rect,displays,timer,schedule,startup=false,error='',hidden=false,ready=false;
const screenAt=({x,y})=>displays.find(d=>x>=d.x&&x<d.x+d.width&&y>=d.y&&y<d.y+d.height)??displays.reduce((a,b)=>{
  const distance=d=>Math.hypot(Math.max(d.x-x,x-d.x-d.width,0),Math.max(d.y-y,y-d.y-d.height,0));
  return distance(a)<=distance(b)?a:b;
});
const point=()=>({x:rect.x+rect.width/2,y:rect.y+rect.height/2});
const physical=(r,d)=>({x:Math.round(r.x*d),y:Math.round(r.y*d),width:Math.round(r.width*d),height:Math.round(r.height*d)});
const scaledPoint=({x,y},scale)=>({x:x/scale,y:y/scale});
const bounds=(d)=>physical(d.area,1/d.scale);
function position(home=false,restore=false){
  // Saved origins and Win32 work areas are physical pixels. Only resizing
  // an existing window should keep its bottom centre fixed.
  const d=home?screenAt(cursor):screenAt(restore?rect:point());
  const size=Math.round(petSize(p.size/100).width*d.scale),area=d.area;
  const at=home?{x:area.x+area.width-size-18*d.scale,y:area.y+area.height-size-6*d.scale}:
    restore?rect:{x:point().x-size/2,y:rect.y+rect.height-size};
  rect=fitBounds({...at,width:size,height:size},area);
  call('bounds',rect);
}
let cursor,walk=null,nextWalk=90000,previewAt=0;
function stopWalk(){
  nextWalk=performance.now()+90000;
  if(!walk)return;
  walk=null;
  call('bounds',rect);
}
// Keep the saved sitting position independent of the temporary walk path.
function stroll(now,eligible){
  if(hidden||!ready||drag||p.paused||activeBubble)return;
  const preview=previewAt&&now>=previewAt;
  if(!walk){
    if(!preview&&(!eligible||now<nextWalk||!p.stroll||!p.autonomy||
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches))return;
    previewAt=0;
    const a=screenAt(point()).area,dir=point().x<a.x+a.width/2?1:-1;
    const space=dir>0?a.x+a.width-rect.x-rect.width:rect.x-a.x;
    walk={start:now,dir,dx:dir*Math.max(0,Math.min(space,rect.width*strollRange(p.character==="gold"))),
      dy:a.y+a.height-rect.y-rect.height};
  }
  const t=now-walk.start;
  if(t>=8000){stopWalk();nextWalk=now+210000;return}
  const {travel,up,pose}=sampleStroll(t,p.character==="gold",walk.dir,Math.abs(walk.dx)/rect.width);
  const x=Math.round(rect.x+walk.dx*travel),y=Math.round(rect.y+walk.dy*up);
  if(x!==walk.x||y!==walk.y){
    walk.x=x;walk.y=y;call("bounds",{...rect,x,y});
  }
  return pose;
}
function savePos(){
  if(p.remember){p.x=rect.x;p.y=rect.y}
  else{delete p.x;delete p.y}
}
function stop(commit=true){
  if(!drag)return;
  call('dragTracking',false);
  if(drag?.active){
    const d=screenAt(point());
    if(d.scale!==drag.scale)position();
    if(commit&&p.snap){
      rect=physical(snapBounds(physical(rect,1/d.scale),bounds(d)),d.scale);
      call('bounds',rect);
    }
    cb.DragEnd();savePos();publish();
  }
  drag=null;
  flushDue();
}
function track(pos){
  stopWalk();
  cursor=pos;
  const d=screenAt(pos);
  if(drag){
    if(d.scale!==drag.scale){
      const size=Math.round(petSize(p.size/100).width*d.scale);
      const next=fitBounds({x:pos.x-drag.ax*size,y:pos.y-drag.ay*size,width:size,height:size},d.area);
      if(!drag.active){clear();cb.DragStart()}
      rect=next;
      drag={...drag,...beginDrag(physical(rect,1/d.scale),scaledPoint(pos,d.scale),performance.now()),active:true,scale:d.scale};
      call('bounds',rect);
      cb.DragMove({x:0,y:0});
      return;
    }
    const s=drag.scale;
    const step=moveDrag(drag,scaledPoint(pos,s),physical(d.area,1/s),performance.now());
    if(step?.start){clear();cb.DragStart()}
    if(step?.changed){
      rect=physical(step.next,s);
      call('bounds',rect);
      cb.DragMove(step.velocity);
    }
  }else if(!p.paused&&p.mouse){
    cb.Activity({type:'mouse-move',nx:2*(pos.x-d.x)/d.width-1,ny:2*(pos.y-d.y)/d.height-1,
      gazeX:Math.tanh((pos.x-rect.x-.56*rect.width)/(240*d.scale)),
      gazeY:Math.tanh((pos.y-rect.y-.38*rect.height)/(210*d.scale))});
  }
}
window.petApi={deferCharacter:true,stroll,onEntrance:fn=>cb.Entrance=fn,onFeed:fn=>cb.Feed=fn,say,beginDrag:()=>{
  if(p.through||hidden||!ready)return;
  stopWalk();
  const scale=screenAt(point()).scale;
  drag={...beginDrag(physical(rect,1/scale),scaledPoint(cursor,scale),performance.now()),scale,
    ax:(cursor.x-rect.x)/rect.width,ay:(cursor.y-rect.y)/rect.height};
  call('dragTracking',true);
},cancelDrag:()=>stop(false),endDrag:()=>stop(),openMenu:()=>call('menu',p.size),
setScale:v=>change('size',Math.round(v*100))};
for(const n of ['Activity','Character','Reminder','DragStart','DragMove','DragEnd','Paused','Preferences'])
  petApi['on'+n]=fn=>cb[n]=fn;
let activeBubble='',lastTalk=-Infinity,lastPat=-Infinity;
let alarm=0;
function armNote(time){
  clearTimeout(alarm);
  if(!Number.isFinite(time))return;
  alarm=setTimeout(async()=>{
    if(hidden||drag?.active||activeBubble){armNote(Date.now()+1500);return}
    try{
      const result=await call('notifyNote');
      if(result.show) {showBubble('note',6500);cb.Reminder()}
      armNote(result.next);
    }catch{armNote(Date.now()+30000)}
  },Math.max(0,Math.min(time-Date.now(),2147483000)));
}
const greeted=new Set();
function clear(){clearTimeout(timer);activeBubble='';call('clear')}
function say(scene){
  if(!p.dialogue||hidden||p.paused||!ready||drag?.active||activeBubble||
    !['hello','pat','break','return','feed'].includes(scene))return;
  const profile=p[p.character+'Talk']||{};
  const clock=new Date(),time=String(clock.getHours()).padStart(2,'0')+':'+String(clock.getMinutes()).padStart(2,'0');
  const {from,to}=profile;
  if(from&&to&&from!==to&&(from<to?time>=from&&time<to:time>=from||time<to))return;
  const now=performance.now();
  if(scene==='hello'){
    if(greeted.has(p.character))return;
    greeted.add(p.character);
  }else if(scene==='pat'){
    if(now-lastPat<60000)return;
    lastPat=now;
  }else if(scene!=='feed'&&now-lastTalk<480000)return;
  lastTalk=now;
  const prefix=profile.nick&&['hello','return'].includes(scene)?profile.nick+'，':'';
  const line=profile[scene]||(prefix?'\n':'');
  showBubble('talk-'+scene,3900,prefix+line);
}
const deferred=new Set();
function due(events){
  for(const key of events)deferred.add(key);
  flushDue();
}
function flushDue(){
  if(hidden||drag?.active||!deferred.size)return;
  const events=[...deferred].filter(k=>p[k]);
  deferred.clear();
  if(events.length)remind(events);
}
function remind(events){
  if(hidden||drag?.active)return;
  showBubble(events.length===2?'both':events[0],6500);
  cb.Reminder();
}
function showBubble(kind,ms,text=''){
  stopWalk();
  const d=screenAt(point());
  const a=placeBubble(physical(rect,1/d.scale),bounds(d));
  activeBubble=kind;
  call('bubble',{...physical(a.bounds,d.scale),theme:p.character,kind,text,tail:a.tail,below:a.below,top:p.top});
  clearTimeout(timer);timer=setTimeout(clear,ms);
}
function publish(){
  if(!ready)return;
  call('publish',{...p,error,startup,timing:schedule.snapshot()}).catch(e=>{error=String(e)});
}
function apply(k){
  stopWalk();previewAt=0;
  const all=k==='init'||k==='reset';
  if(activeBubble.startsWith('talk-')&&(!p.dialogue||p.paused))clear();
  if(all||['character','top','size','water','stand'].includes(k))clear();
  if(all||k==='character')cb.Character(p.character);
  if(all||['paused','keys','mouse'].includes(k))cb.Paused(p.paused||hidden);
  if(k==='size'||k==='reset'||k==='home'){stop();position(k!=='size')}
  if(k==='through'&&p.through)stop();
  if(['size','remember','reset','home'].includes(k))savePos();
  cb.Preferences({...p});
  publish();
}
async function change(k,v){
  error='';
  if(k==='preview-walk'){
    if(!p.paused&&!hidden){stopWalk();if(activeBubble.startsWith('talk-'))clear();previewAt=performance.now()+650}
    return;
  }
  if(k==='reset'||k==='startup'){
    try{startup=await call('startup',k==='startup'&&v)}
    catch{error='请检查 Windows 启动应用设置'}
    if(k==='startup')return publish();
    Object.assign(p,defaults);
  }else if(k==='preview-water'||k==='preview-stand')return remind([k.slice(8)]);
  else if(k!=='home'){
    const value=normalize(k,v);
    if(value===undefined)return;
    p[k]=value;
  }
  if(k==='reset')deferred.clear();
  else if(k==='water'||k==='stand')deferred.delete(k);
  schedule.configure(k);
  apply(k);
}
window.receive=(action,data)=>{
  if(!ready)return;
  switch(action){
    case 'deadline':armNote(data);return;
    case 'completed':if(!hidden&&!drag?.active)cb.Reminder();return;
    case 'feed':
      if(hidden||p.paused||drag?.active)return;
      stopWalk();previewAt=0;
      if(activeBubble.startsWith('talk-'))clear();
      cb.Feed?.();return;
    case 'update':return change(...data);
    case 'toggle':return change(data,!p[data]);
    case 'track':return track(data);
    case 'activity':
      stopWalk();
      if(data.type==='key-down'||data.type==='mouse-down')previewAt=0;
      if(data.type==='mouse-up'&&data.button===1)stop();
      if(activeBubble.startsWith('talk-')&&data.type==='key-down')clear();
      if(!p.paused&&(data.type.startsWith('key')?p.keys:p.mouse))cb.Activity(data);
      return;
    case 'wake':schedule.refresh();call('nextNote').then(armNote).catch(console.error);return;
    case 'monitor':
      if(!data?.length)return;
      stopWalk();
      stop(false);clear();displays=data;position();savePos();publish();break;
    case 'visibility':
      stopWalk();previewAt=0;
      hidden=data;
      if(hidden){stop(false);clear()}
      cb.Paused(p.paused||hidden);
      if(!hidden)flushDue();
      break;
    case 'error':error=data;publish();break;
  }
};
window.addEventListener('DOMContentLoaded',async()=>{
  const initial=await call('init');
  displays=initial.screens;cursor=initial.cursor;startup=initial.startup;
  const old=initial.prefs||{};
  for(const k in defaults)p[k]=normalize(k,old[k])??defaults[k];
  if(p.remember&&Number.isInteger(old.x)&&Number.isInteger(old.y)){
    const scale=initial.legacy?displays[0].scale:1;
    rect={x:old.x*scale,y:old.y*scale};
    position(false,true);
  }else{
    cursor=displays[0];position(true);cursor=initial.cursor;
  }
  savePos();
  schedule=createSchedule(p,{due,changed:()=>publish()});
  ready=true;
  apply('init');
  await poseSets[p.character];
  cb.Entrance?.();
  if(cb.Entrance)await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  await call('show');
  call('nextNote').then(armNote).catch(console.error);
});
})();
