const keyByCode=new Map(keyboard.caps.map(k=>[k.code,k]));
const ease=t=>t*t*(3-2*t);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mix=(a,b,t)=>a+(b-a)*t;
const phase=(ms,duration)=>ease(clamp(ms/duration,0,1));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function restState(){
  return {held:[],buttons:new Set(),presses:{},taps:[],moves:{},last:-Infinity,
    click:-Infinity,wheelAt:-Infinity,move:-Infinity,keyTime:-Infinity,until:0,mouse:false,
    shift:0,dip:0,nx:0,ny:0,dx:0,dy:0};
}
let state=restState(),pending=0;
function clearPose(){state=restState();schedule()}
function respond(e,project=false){
  const s=state,now=performance.now();
  if(e.held){
    s.held=e.held.map(i=>keyboard.caps[i]?.code).filter(Boolean);
    for(const t of s.taps)if(!s.held.includes(t.code))t.up??=now;
    if(e.type==="key-down"){
      const k=keyboard.caps[e.slot??e.held.at(-1)];
      if(!k)return;
      const digit=k.code===57 && s.mouse?-5:k.digit;
      if(digit>0&&!s.buttons.size)s.mouse=false;
      s.taps=s.taps.filter(t=>t.code!==k.code);
      s.taps.push({code:k.code,digit,at:now,project});
      if(digit>0)s.keyTime=now;
    }
  }else if(e.type==="mouse-up"){
    s.buttons.delete(e.button);
    if(s.presses[e.button])s.presses[e.button].up=now;
    s.move=now;
  }else{
    if(e.type==="mouse-move"&&!s.buttons.size&&now-s.keyTime<125&&!s.mouse)return;
    if(!s.mouse){
      s.reach=now;
      s.land=now+(s.gold?310:286);
    }
    s.mouse=true;s.move=now;
    if(e.type==="mouse-move"){
      s.nx=clamp(e.nx??0,-1,1);
      s.ny=clamp(e.ny??0,-1,1);
    }else if(e.type==="mouse-down"){
      s.buttons.add(e.button);s.button=e.button;
      const start=Math.max(now,s.land);
      s.presses[e.button]={start};
      s.click=start+36;
    }else if(e.type==="wheel"){
      const direction=Math.sign(e.direction);
      if(now-s.wheelAt<125&&direction===s.direction){
        s.wheelEnd=Math.max(now,s.wheelAt)+156;
      }else{
        s.wheelAt=Math.max(now,s.land);
        s.wheelEnd=s.wheelAt+156;
      }
      s.direction=direction;
    }
  }
  s.until=now+1900;
  schedule();
}
let idleTimer=0;
function schedule(){
  if(idleTimer){clearTimeout(idleTimer);idleTimer=0}
  if(!pending)pending=requestAnimationFrame(tick);
}
// One quiet goodnight per local night, even across character switches.
let lastGoodnight;
function bedtimeNote(action,now){
  if(action?.name!=="doze"||currentCharacter!=="blond"||!prefs.night||!prefs.expressions||!behavior.clip){
    delete stage.dataset.bedtime;
    return;
  }
  const date=new Date();
  date.setHours(date.getHours()-6);
  const night=date.toDateString();
  if(lastGoodnight!==night&&now-behavior.clip.start<400){
    lastGoodnight=night;
    stage.dataset.bedtime="早点休息呀";
  }
}
function tick(){
  pending=0;
  const now=performance.now();
  const sample=dragging?{}:poseAt(now,currentCharacter,state);
  if(carrying)carrying=sampleCarry(carry,emotion,sample,now,dragging,currentCharacter==="gold");
  if(!carrying&&waitingToEnter)welcome();
  if(!paused||carrying){
    const holding=dragging||state.buttons.size||state.held.length;
    if(!carrying&&!paused)sample.gesture=behaviorAt(behavior,emotion,now,prefs,currentCharacter==="gold",holding);
    sample.face=sampleEmotion(emotion,now,holding,sample.gesture);
    stage.dataset.rest=prefs.expressions?sample.face.rest:"";
    if(!prefs.expressions)sample.face={lift:sample.face.lift,mood:1,previous:1,blend:1,blink:0,x:0,y:0,fast:false};
  }
  if((sample.gesture?.arrival>=1680||sample.gesture?.snack>=1400)&&behavior.clip&&!behavior.clip.spoke){
    behavior.clip.spoke=true;
    window.petApi.say?.(behavior.clip.name);
  }
  if(sample.gesture?.name==="wrist"&&behavior.clip&&!behavior.clip.spoke){
    behavior.clip.spoke=true;
    window.petApi.say?.("break");
  }
  if(prefs.dialogue!==false&&(lastGoodnight||sample.gesture?.name==='doze'))bedtimeNote(sample.gesture,now);
  else if(stage.dataset.bedtime)delete stage.dataset.bedtime;
  sample.highlight=prefs.highlight;
  if(!paused&&!carrying&&!dragging&&window.petApi.stroll){
    const walk=window.petApi.stroll(now,!state.buttons.size&&!state.held.length&&sample.face.rest!=="sleep"&&!behavior.clip);
    applyStroll(sample,walk,now,currentCharacter==="gold");
  }
  if(sample.standing)sample.standing.amplitude=prefs.amplitude/100;
  actors.classList.toggle("quiet",!!prefs.quiet&&!dragging&&!paused&&emotion.typingCount>=4&&now-emotion.typing<1400);
  const work=currentActor?.querySelector(".work");
  if(work?.poses)paintPose(work,currentCharacter,work.poses,sample);
  if(carrying||sample.standing||sample.gesture?.arrival!==undefined){schedule();return}
  if(paused)return;
  if(now<state.until||sample.face.fast)schedule();
  else idleTimer=setTimeout(schedule,sample.face.rest==="sleep"?140:78);
}
function mouseCenter(gold,s){
  return {x:(gold?34:49)+s.dx,y:(gold?529:452)+s.dy};
}
// Front view, side +1 is the typist's right. Coordinates are in design pixels.
const spread=[[22,48],[6,51],[-10,48],[-25,40],[33,23]];
function home(gold,side){
  const p=keyboard.point(keyByCode.get(side>0?36:33),gold);
  return {x:p.x-side*(gold?21:25),y:p.y-(gold?56:62)};
}
function keyWrist(gold,side,taps){
  const rest=home(gold,side),unit=gold?.88:1;
  let x=rest.x,y=rest.y,prev;
  // Intersect feasible finger ranges, giving the latest strike priority.
  for(const t of taps){
    const i=Math.abs(t.digit)-1,[u,v]=spread[i];
    const p=keyboard.point(keyByCode.get(t.code),gold);
    const cx=p.x-side*u*unit,cy=p.y-(v+10)*unit;
    const reach=(i===0||i===4?14:10)*unit;
    x=clamp(x,cx-reach,cx+reach);
    if(prev&&Math.abs(prev.cx-cx)<42&&Math.abs(prev.cx-cx)>reach+prev.reach){
      x=mix(prev.cx,cx,.5);
    }
    prev={cx,reach};
    y=clamp(y,cy-9*unit,cy+9*unit);
  }
  return {x,y};
}
function fingers(wrist,side,gold,grip,s){
  const unit=gold?.88:1;
  return spread.map(([u,v],i)=>{
    const curl=i===0?Math.max(s.press[1]||0,s.press[3]||0):i===1?s.press[2]||0:0;
    const roll=i===0?Math.max(s.roll,s.press[3]||0):0;
    const mx=mix([14,-8,-22,-31,31][i],0,roll)-(i===1?5*Math.max(s.roll,s.press[3]||0):0);
    const my=[47,48,41,32,28][i]+6*curl+(i===0?6*s.wheel:0);
    return {x:wrist.x+side*mix(u*unit,mx,grip),
      y:wrist.y+mix(v*unit,my,grip)};
  });
}
// Use a cubic with an incoming tangent when an unfinished move changes course.
function route(from,to,p,v,span){
  return mix(from,to,ease(p))+clamp((v||0)*span,-84,84)*p*(1-p)**2;
}
function sampleHand(s,now,gold,side){
  const grip=side===1&&s.mouse;
  const taps=s.taps.filter(t=>Math.sign(t.digit)===side && now<t.release+245);
  const active=taps.filter(t=>now<t.release);
  const tap=grip?null:(active.at(-1)??taps.at(-1));
  const name=grip?"mouse":tap?tap.at+"-"+tap.code:"home";
  const track=s.moves[side]??={};
  const m=mouseCenter(gold,s);
  const goal=grip?{x:m.x,y:m.y-39}:keyWrist(gold,side,active.length?active:tap?[tap]:[]);
  if(track.name!==name || track.gold!==gold || (!grip&&dist(track.goal,goal)>.01)){
    const from=track.gold===gold?track.pose:{...home(gold,side),grip:0};
    const distance=dist(goal,from);
    const crossing=grip||from.grip>.05;
    const span=crossing?(grip?s.land-s.reach:(gold?300:275)):
      tap?(gold?75:66)+Math.min(165,distance*.89):165+distance*.45;
    const start=Math.max(track.time??-Infinity,grip?s.reach:tap?.at??now);
    Object.assign(track,{name,gold,goal,from,start,span,
      vx:track.speedX,vy:track.speedY,
      height:crossing?Math.min(gold?32:43,8+distance*.15):Math.min(25,2+distance*.18)});
  }
  const {from,start,span,height}=track;
  const p=clamp((now-start)/span,0,1);
  const lift=16*p*p*(1-p)*(1-p)*height;
  const pose={x:route(from.x,goal.x,p,track.vx,span),
    y:route(from.y,goal.y,p,track.vy,span)-lift,
    grip:mix(from.grip,+grip,phase(p-(grip?.38:0),grip?.62:.56))};
  if(tap){
    // A small wrist follow-through carries the palm past the finger strike.
    const pressure=phase(now-start-span+36,46)*(1-phase(now-start-span-18,93));
    pose.y+=pressure*(gold?1.8:2.6);
  }
  pose.tips=fingers(pose,side,gold,pose.grip,s);
  // Fingers open as the forearm travels, then curl onto the device.
  const opening=lift/43;
  pose.tips.forEach((tip,i)=>{
    tip.x+=side*opening*[3,.5,-2,-5,6][i];
    tip.y-=opening*[5,2,4,8,3][i];
  });
  const dt=now-track.time;
  if(dt>0){
    track.speedX=(pose.x-track.pose.x)/dt;
    track.speedY=(pose.y-track.pose.y)/dt;
  }
  track.pose=pose;track.time=now;
  if(tap){
    for(const t of active){
      if(t.hit===undefined){
        t.hit=start+span;
        t.release=Math.max(t.hit+42,t.up??Infinity);
      }
    }
  }
  // Keep each digit's release independent of the next digit's approach.
  const occupied=new Set();
  for(const t of [...s.taps].reverse()){
    if(Math.sign(t.digit)!==side||!Number.isFinite(t.hit))continue;
    const i=Math.abs(t.digit)-1;
    if(occupied.has(i))continue;
    occupied.add(i);
    const target=keyboard.point(keyByCode.get(t.code),gold);
    const tip=pose.tips[i],delta=dist(target,tip);
    const reach=phase(now-t.at,Math.max(1,t.hit-t.at));
    const release=phase(now-t.release,gold?83:68);
    const weight=(1-release)*(1-phase(delta-27,13))*(grip?1-phase(now-s.reach,56):1);
    const strike=phase(now-t.hit+39,39);
    const arch=Math.sin(Math.PI*reach)*(gold?6:9);
    tip.x=mix(tip.x,target.x,reach*weight);
    tip.y=mix(tip.y,target.y-(1-strike)*12,reach*weight)-arch*weight;
    tip.press=strike*weight;
    tip.bend=reach*weight;
  }
  relaxNeighbors(pose,side,gold);
  // Start a repeated digit from its previous extension, even during release.
  if(from.tips&&p<1){
    const fade=1-phase(p,.52);
    pose.tips.forEach((tip,i)=>{
      if(tip.press>=.99)return;
      tip.x=mix(tip.x,pose.x+from.tips[i].x-from.x,fade);
      tip.y=mix(tip.y,pose.y+from.tips[i].y-from.y,fade);
    });
  }
  return pose;
}
function relaxNeighbors(pose,side,gold){
  const unit=gold?.88:1;
  const fingers=pose.tips;
  // Preserve finger order across the knuckles when one reaches sideways.
  for(let i=0;i<4;i++){
    const strength=fingers[i].bend||0;
    if(!strength)continue;
    for(const dir of [-1,1]){
      for(let j=i+dir;j>=0&&j<4;j+=dir){
        const other=fingers[j];
        if(other.bend>.01)break;
        const gap=side*dir*(fingers[j-dir].x-other.x);
        other.x-=side*dir*Math.max(0,13*unit-gap);
        other.y-=strength*unit*(Math.abs(j-i)===1?4:1.5);
      }
    }
  }
}

// In 3D the elbow lies on the intersection of two spheres. Project the
// outward/down pole onto this circle to select the same bend on every frame.
function solveArm(hand,gold,side,s){
  const root=(gold?(side>0?168:337):(side>0?239:380))+s.shift;
  const upper=gold?93:98,lower=gold?103:110;
  let sx=root+clamp((hand.x-root)*.115,-13,13);
  const sy=(gold?367:322)+s.dip+hand.grip*5;
  const dy=hand.y-sy,limit=upper+lower-4;
  const width=Math.sqrt(limit**2-dy*dy);
  sx=clamp(sx,hand.x-width,hand.x+width);
  const dx=hand.x-sx;
  const free=Math.sqrt(Math.max(0,limit**2-dx*dx-dy*dy));
  const z=(gold?95:106)*Math.tanh(free/(gold?95:106));
  const length=Math.hypot(dx,dy,z);
  const u=dx/length,v=dy/length,w=z/length;
  const along=(upper**2-lower**2+length**2)/(2*length);
  const px=-side*mix(.68,.15,hand.grip),py=.94,pz=mix(-.48,-.86,hand.grip);
  const dot=px*u+py*v+pz*w;
  const a=px-dot*u,b=py-dot*v,c=pz-dot*w;
  const radius=Math.sqrt(upper**2-along**2)/Math.hypot(a,b,c);
  const elbow={x:sx+u*along+a*radius,y:sy+v*along+b*radius,z:w*along+c*radius};
  return {root:{x:sx,y:sy,z:0},elbow,wrist:{x:hand.x,y:hand.y,z},upper,lower};
}
function poseAt(now,id,s){
  const gold=s.gold=id==="gold",dt=Math.min(80,Math.max(0,now-s.last));
  s.last=now;
  if(s.mouse&&!s.buttons.size&&now-s.move>850)s.mouse=false;
  const f=1-Math.exp(-dt/(gold?59:45));
  s.dx=mix(s.dx,s.mouse?(gold?15:21)*s.nx:0,f);
  s.dy=mix(s.dy,s.mouse?(gold?17:19)*s.ny:0,f);
  const buttons=new Set();
  s.press={};
  for(const [id,stamp] of Object.entries(s.presses)){
    const end=Math.max(stamp.start+71,stamp.up??Infinity);
    const t=phase(now-stamp.start,36)*(1-phase(now-end,61));
    s.press[id]=t;
    if(t>.68)buttons.add(+id);
  }
  const wheelTime=now-s.wheelAt;
  s.roll=phase(wheelTime,64)*(1-phase(now-(s.wheelEnd??-Infinity),86));
  s.wheel=s.roll?Math.sin(Math.PI*Math.max(0,wheelTime-36)/171)*s.roll*s.direction:0;
  const ring=now<s.click?1:(now-s.click)/240;
  for(const t of s.taps){
    t.release=t.hit===undefined?Infinity:Math.max(t.hit+42,t.up??Infinity);
    if(t.hit===undefined&&t.up!==undefined&&now-t.up>320)t.release=t.up;
  }
  s.taps=s.taps.filter(t=>now<t.release+365);
  const recent=s.taps.findLast(t=>now<t.release+300);
  const zone=recent&&keyByCode.get(recent.code).x>=15;
  const goal=s.mouse?(gold?-35:-47)+s.dx*.26:zone?-34:recent?(gold?11:16):0;
  const lean=1-Math.exp(-dt/(s.mouse?96:goal?132:155));
  s.shift=mix(s.shift,goal,lean);
  s.dip=mix(s.dip,(s.mouse?7:recent?4:0),lean);
  const hands=[1,-1].map(side=>{
    const hand=sampleHand(s,now,gold,side);
    hand.arm=solveArm(hand,gold,side,s);
    return hand;
  });
  const held=s.taps.filter(t=>now>=t.hit&&now<t.release).map(t=>t.code);
  const projections=keyboard.projections(s.taps,now,gold);
  return {...s,hands,buttons,held,ring,projections};
}
