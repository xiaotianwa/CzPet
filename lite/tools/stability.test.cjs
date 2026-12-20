const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../renderer/stroll.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../bridge.js'),'utf8');
const about=fs.readFileSync(path.join(__dirname,'../about.js'),'utf8');
test('update checks are manual and compare numeric release components',async()=>{
  let tag='v1.0.10',calls=0,opened=false;
  const elements={};
  const root={querySelector:key=>elements[key]??={querySelector:()=>({})}};
  const ctx={window:{center:{releases(){opened=true}}},AbortSignal,
    fetch:async url=>{
      calls++;
      assert.equal(url,'https://api.github.com/repos/xiaotianwa/CzPet/releases/latest');
      return {ok:!!tag,status:tag==='limited'?429:200,json:async()=>({tag_name:tag,assets:[
        {name:'ChenZePetLite-Setup.exe',size:20971520,state:'uploaded'}]})};
    }};
  vm.runInNewContext(about.replace('__VERSION__','1.0.9'),ctx);
  ctx.window.showAbout(root);
  const check=elements['#updates'],status=elements['#update-result'];
  check.dataset={};
  assert.equal(calls,0);
  await check.onclick();
  assert.match(status.textContent,/发现新版本/);
  assert.match(status.textContent,/20\.0 MB/);
  assert.equal(opened,false);
  await check.onclick();assert.equal(opened,true);
  check.dataset={};
  tag='limited';await check.onclick();assert.match(status.textContent,/限制/);
  for(const [v,expected] of [['v1.0.9',/已是最新/],['v1.0.1',/高于/],['v2.0.0-beta',/无法/],['',/无法/]]){
    tag=v;await check.onclick();assert.match(status.textContent,expected);
    assert.equal(check.disabled,false);
  }
});
const [preferences,drag,reminders]=['preferences','drag','reminders'].map(id=>require('../../electron/'+id+'.cjs'));
function display(scale,x=0){
  return {x,y:0,width:3840,height:2160,scale,area:{x,y:0,width:3840,height:2100}};
}
async function launch(prefs,screens=[display(1)],legacy=false){
  let init,now=0;
  const out={bubbles:[],tracking:[]};
  const ctx={shared:[preferences,drag,{...reminders,createSchedule:(p,callbacks)=>
    reminders.createSchedule(p,{...callbacks,now:()=>now,later:()=>0,cancel:()=>{}})}],
    location:{pathname:'/renderer/index.html'},document:{addEventListener(){}},
    addEventListener(k,v){if(k==='DOMContentLoaded')init=v},poseSets:{},console,
    Date:class extends Date {getHours(){return 23} getMinutes(){return 30}},performance:{now:()=>now},clearTimeout(){},setTimeout(){},
    __TAURI__:{core:{invoke:async(_,p)=>{
      if(p.op==='init')return {screens,cursor:{x:0,y:0},prefs,legacy};
      if(p.op==='publish')out.saved=p.data;
      if(p.op==='bounds')out.rect={...p.data};
      if(p.op==='bubble'){out.bubbles.push(p.data.kind);out.text=p.data.text}
      if(p.op==='dragTracking')out.tracking.push(p.data);
    }}}};
  ctx.window=ctx;
  vm.runInNewContext(source,ctx);
  for(const e of ['Character','Paused','Preferences','DragStart','DragEnd','DragMove','Reminder','Activity'])ctx.petApi['on'+e](()=>{});
  await init();
  out.api=ctx.petApi;
  out.emit=async(k,v)=>{await ctx.receive(k,v);await new Promise(setImmediate)};
  out.waitMinutes=async m=>{now+=m*60000;await out.emit('wake')};
  return out;
}
test('repeated restarts keep exact physical origin on primary and negative secondary',async()=>{
  for(const scale of [1,1.25,1.5,1.75,2])for(const x of [1501,-2699]){
    const screens=x<0?[display(1),display(scale,-3840)]:[display(scale)];
    let prefs={x,y:903};
    for(let n=0;n<10;n++){
      const app=await launch(prefs,screens);
      const size=Math.round(211*scale);
      assert.deepEqual(app.rect,{x,y:903,width:size,height:size});
      prefs=app.saved;
    }
  }
});
test('migrate legacy coordinates once and clamp disconnected monitors',async()=>{
  const a=await launch({x:300,y:400},[display(1.5)],true);
  assert.deepEqual(a.rect,{x:450,y:600,width:317,height:317});
  assert.deepEqual((await launch(a.saved,[display(1.5)])).rect,a.rect);
  assert.deepEqual((await launch({x:-500,y:3099})).rect,{x:0,y:1889,width:211,height:211});
});
test('hidden reminders collapse and flush once on return',async()=>{
  const app=await launch({water:true,stand:true});
  await app.emit('visibility',true);
  await app.waitMinutes(45);await app.waitMinutes(15);await app.waitMinutes(120);
  assert.deepEqual(app.bubbles,[]);
  await app.emit('visibility',false);await app.emit('visibility',false);
  assert.deepEqual(app.bubbles,['both']);
});
test('mixed DPI drag resizes immediately and removal persists new bounds',async()=>{
  const main=display(1),left=display(2,-3840);
  const app=await launch({x:200,y:300},[main,left]);
  await app.emit('track',{x:300,y:400});
  app.api.beginDrag();
  await app.emit('track',{x:-900,y:800});
  assert.deepEqual(app.rect,{x:-1100,y:600,width:422,height:422});
  app.api.endDrag();await app.emit('wake');
  assert.equal(app.saved.x,-1100);
  await app.emit('monitor',[]);
  assert.equal(app.rect.x,-1100);
  await app.emit('monitor',[main]);
  assert.equal(app.rect.x,0);
  assert.equal(app.rect.width,211);
  assert.equal(app.saved.x,0);
  assert.equal(app.saved.y,app.rect.y);
});
test('dialogue respects cooldown, drag, visibility, opt-out and higher priority reminders',async()=>{
  const app=await launch({});
  const say=async scene=>{app.api.say(scene);await app.emit('wake')};
  await say('hello');
  await app.emit('activity',{type:'key-down'});
  await say('hello');
  await say('break');
  assert.deepEqual(app.bubbles,['talk-hello']);
  app.api.beginDrag();await say('pat');
  await app.emit('track',{x:70,y:80});await say('pat');
  app.api.endDrag();
  await app.emit('update',['preview-water']);
  await app.waitMinutes(10);await say('return');
  assert.deepEqual(app.bubbles,['talk-hello','talk-pat','water']);
  await app.emit('visibility',true);await say('return');
  await app.emit('visibility',false);await app.emit('update',['dialogue',false]);
  await say('return');await app.emit('update',['preview-stand']);
  assert.deepEqual(app.bubbles,['talk-hello','talk-pat','water','stand']);
});
test('both arrivals settle and key presses interrupt without delaying input',()=>{
  const scripts=['motion','emotion','behavior'].map(f=>fs.readFileSync(path.join(__dirname,'../../renderer/'+f+'.js'),'utf8'));
  const m=vm.runInNewContext(scripts.join('\n')+'\n;({newBehavior,newEmotion,startBehavior,activityBehavior,behaviorAt})',
    {keyboard:require('../../renderer/keyboard.js')});
  for(const gold of [true,false]){
    const b=m.newBehavior(0,()=>.2),e=m.newEmotion(0);
    const at=t=>m.behaviorAt(b,e,t,preferences.defaults,gold,false,10);
    m.startBehavior(b,'hello',0);
    assert.equal(at(0).arrival,0);
    assert.equal(at(1100).arrival,1100);
    assert.ok(at(2100).shine>0);
    assert.equal(at(2700),null);
    assert.equal(at(5500).name,'notice');
    m.startBehavior(b,'hello',6000);at(6200);
    m.activityBehavior(b,{type:'key-down'},6201);
    assert.equal(b.clip,null);
    assert.equal(at(6230),null);assert.equal(at(6450),null);
  }
});
test('disabling or resetting a pending reminder prevents stale bubbles',async()=>{
  const app=await launch({water:true,stand:true});
  await app.emit('visibility',true);await app.waitMinutes(60);
  await app.emit('update',['water',false]);await app.emit('visibility',false);
  assert.deepEqual(app.bubbles,['stand']);
  await app.emit('visibility',true);await app.waitMinutes(60);
  await app.emit('update',['reset']);await app.emit('visibility',false);
  assert.deepEqual(app.bubbles,['stand']);
});
test('dragging while paused still moves, with one deferred reminder',async()=>{
  const app=await launch({water:true,paused:true,x:50,y:50});
  app.api.beginDrag();await app.emit('track',{x:80,y:70});
  await app.waitMinutes(60);
  assert.deepEqual(app.bubbles,[]);
  app.api.endDrag();await app.emit('wake');
  assert.deepEqual(app.tracking,[true,false]);
  assert.deepEqual(app.bubbles,['water']);
  assert.equal(app.saved.x,130);
});

test('stroll returns to the saved seat on input, completion and monitor changes',async()=>{
  for(const character of ['blond','gold']){
    const app=await launch({character,x:1780,y:350},[display(1.75)]);
    const seat={...app.rect};
    assert.equal(app.api.stroll(87000,true),undefined);
    app.api.stroll(95000,true);
    const middle=app.api.stroll(98500,true);
    await new Promise(setImmediate);
    assert.notEqual(app.rect.x,seat.x);
    assert.equal(app.rect.y+seat.height,2100);
    assert.equal(app.saved.x,seat.x);assert.ok(Number.isFinite(middle.walk));
    await app.emit('activity',{type:'key-down'});
    assert.deepEqual(app.rect,seat);
    app.api.stroll(120000,true);app.api.stroll(128000,true);
    await new Promise(setImmediate);
    assert.deepEqual(app.rect,seat);
    app.api.stroll(360000,true);app.api.stroll(362000,true);
    await app.emit('monitor',[display(1.75)]);
    assert.deepEqual(app.rect,seat);
  }
});
test('quiet hours cross midnight, reminders remain available, profiles do not bleed',async()=>{
  const app=await launch({blondTalk:{nick:'小新',hello:'早上好',from:'22:30',to:'06:15'},goldTalk:{nick:'大王',hello:'在吗'}});
  app.api.say('hello');await app.emit('wake');
  assert.deepEqual(app.bubbles,[]);
  await app.emit('update',['preview-water']);
  assert.deepEqual(app.bubbles,['water']);
  await app.emit('update',['character','gold']);
  app.api.say('hello');await app.emit('wake');
  assert.equal(app.text,'大王，在吗');
  assert.equal(app.saved.blondTalk.nick,'小新');
});

test('stroll faces the route, plants the stance foot and stops before turning',()=>{
  const rig={};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../../renderer/stroll.js'),'utf8'),rig);
  for(const gold of [true,false])for(const dir of [1,-1]){
    const distance=rig.strollRange(gold);
    let last;
    for(let t=0;t<=8000;t+=5){
      const {travel,pose}=rig.sampleStroll(t,gold,dir,distance);
      const x=travel*dir*distance;
      assert.ok(travel>=0&&travel<=1);
      if(last&&Math.abs(x-last.x)>1e-9){
        assert.equal(pose.profile,true);
        assert.equal(pose.turn,Math.sign(x-last.x));
      }
      if(t===4000){assert.equal(travel,1);assert.ok(!pose.profile)}
      if(t===8000)assert.equal(travel,0);
      const feet=pose.profile?[0,1].map(i=>rig.strollFoot(pose,i)):[];
      for(const [i,foot] of feet.entries()){
        if(!foot.lift&&!last?.feet[i]?.lift&&last?.feet[i]&&pose.turn===last.turn)
          assert.ok(Math.abs(x+pose.turn*foot.x-last.x-last.turn*last.feet[i].x)<1e-8);
      }
      last={x,feet,turn:pose.turn};
    }
  }
});
