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
if(page==='reminder.html'){window.onload=()=>call('show');return}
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
let cursor;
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
window.petApi={deferCharacter:true,beginDrag:()=>{
  if(p.through||hidden||!ready)return;
  const scale=screenAt(point()).scale;
  drag={...beginDrag(physical(rect,1/scale),scaledPoint(cursor,scale),performance.now()),scale,
    ax:(cursor.x-rect.x)/rect.width,ay:(cursor.y-rect.y)/rect.height};
  call('dragTracking',true);
},cancelDrag:()=>stop(false),endDrag:()=>stop(),openMenu:()=>call('menu',p.size),
setScale:v=>change('size',Math.round(v*100))};
for(const n of ['Activity','Character','Reminder','DragStart','DragMove','DragEnd','Paused','Preferences'])
  petApi['on'+n]=fn=>cb[n]=fn;
function clear(){clearTimeout(timer);call('clear')}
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
  const d=screenAt(point());
  const a=placeBubble(physical(rect,1/d.scale),bounds(d));
  call('bubble',{...physical(a.bounds,d.scale),theme:p.character,kind:events.length===2?'both':events[0],tail:a.tail,below:a.below,top:p.top});
  cb.Reminder();clearTimeout(timer);timer=setTimeout(clear,6500);
}
function publish(){
  if(!ready)return;
  call('publish',{...p,error,startup,timing:schedule.snapshot()}).catch(e=>{error=String(e)});
}
function apply(k){
  const all=k==='init'||k==='reset';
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
    case 'update':return change(...data);
    case 'toggle':return change(data,!p[data]);
    case 'track':return track(data);
    case 'activity':
      if(data.type==='mouse-up'&&data.button===1)stop();
      if(!p.paused&&(data.type.startsWith('key')?p.keys:p.mouse))cb.Activity(data);
      return;
    case 'wake':schedule.refresh();return;
    case 'monitor':
      if(!data?.length)return;
      stop(false);clear();displays=data;position();savePos();publish();break;
    case 'visibility':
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
  await call('show');
});
})();
