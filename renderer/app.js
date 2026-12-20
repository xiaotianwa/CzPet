const stage = document.getElementById("stage");
const actors = document.getElementById("actors");
let prefs={size:66,opacity:100,highlight:true,keyNames:false,expressions:true,touch:true,sleep:10,amplitude:100,sensitivity:100};
let holdTimer;
let behavior=newBehavior(performance.now());

let currentCharacter = "blond";
let currentActor;
let dragging = false;
let paused = false;
let press=null;
const carry=carryState(performance.now());
let carrying=false;
function cancelPress(){
  if(!press&&!dragging)return;
  press=null;
  window.petApi.cancelDrag();
}
window.addEventListener("blur",cancelPress);
function makeActor(id, entering = false) {
  const actor = document.createElement("div");
  actor.className = `actor${entering ? " entering" : ""}`;
  actor.dataset.character = id;
  actor.dataset.view = "front";
  actor.dataset.facing = "right";

  const motion = document.createElement("div");
  motion.className = "body-motion";
  const work = document.createElement("canvas");
  work.width=work.height=720;
  poseSets[id].then(poses=>{work.poses=poses;schedule()});
  work.className = "work";
  motion.append(work);
  actor.append(motion);

  function touchTarget(event){
    const box=work.getBoundingClientRect();
    const x=(event.clientX-box.left)/box.width,y=(event.clientY-box.top)/box.height;
    const gold=id==="gold";
    if(y<.04||y>.58||Math.abs(x-.56)>(gold?.17:.26))return null;
    return y<(gold?.27:.36)?"pet-head":"pet-cheek";
  }
  actor.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    press={id:event.pointerId,x:event.screenX,y:event.screenY,type:touchTarget(event),dir:event.clientX<innerWidth*.55?-1:1};
    clearTimeout(holdTimer);
    if(press.type==="pet-head")holdTimer=setTimeout(()=>{
      if(press&&prefs.touch&&prefs.expressions&&!paused&&!dragging){
        press.long=true;
        const now=performance.now();
        emotion.last=now;
        reaction(emotion,now,10,1650,4);
        touchBehavior(behavior,"pat",now,press.dir);
        window.petApi.say?.("pat");
        schedule();
      }
    },550);
    actor.setPointerCapture?.(event.pointerId);
    window.petApi.beginDrag();
  });
  actor.addEventListener("pointercancel",cancelPress);
  actor.addEventListener("lostpointercapture",() => {
    if(press)cancelPress();
  });
  actor.addEventListener("pointerup", event => {
    if(event.button!==0)return;
    const tap=press;
    press=null;
    window.petApi.endDrag();
    clearTimeout(holdTimer);
    if(prefs.touch&&prefs.expressions&&!paused&&!dragging&&!tap?.long&&tap?.type&&tap.id===event.pointerId&&
        Math.hypot(event.screenX-tap.x,event.screenY-tap.y)<5){
      const now=performance.now();
      express(emotion,{type:tap.type},now);
      touchBehavior(behavior,"poke",now,tap.dir);
      schedule();
    }
  });

  actors.append(actor);
  if (entering) { void actor.offsetWidth; actor.classList.remove("entering"); }
  return actor;
}

function chooseCharacter(id) {
  const previous = currentActor;
  currentCharacter = id;
  wake();
  currentActor = makeActor(id, true);
  if (dragging) currentActor.classList.add("dragging");
  if (previous) {
    if(prefs.entrance&&prefs.expressions&&window.petApi.deferCharacter)previous.remove();
    setView(previous.dataset.view, previous.dataset.facing);
    previous.classList.add("leaving");
    setTimeout(() => previous.remove(), 390);
    if(window.petApi.deferCharacter)welcome();
  }
}

let waitingToEnter=false;
function welcome(){
  waitingToEnter=false;
  if(paused||!currentActor||state.held.length||state.buttons.size)return;
  if(dragging||carrying){waitingToEnter=true;return}
  if(prefs.entrance&&prefs.expressions&&!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches){
    const now=performance.now();
    startBehavior(behavior,"hello",now);
    currentActor.classList.add("arrived");
    schedule();
  }
  if(behavior.clip?.name!=="hello")window.petApi.say?.("hello");
}
window.petApi.onEntrance?.(welcome);
window.petApi.onFeed?.(()=>{
  if(dragging||paused||!currentActor)return;
  const now=performance.now();
  waitingToEnter=false;
  wake();clearPose();
  startBehavior(behavior,"feed",now);
  schedule();
});

function setView(view, facing = "right") {
  if (!currentActor) return;
  currentActor.dataset.view = view;
  currentActor.dataset.facing = facing;
}

let emotion=newEmotion(performance.now(),Math.random,currentCharacter);
function wake(){
  behavior=newBehavior(performance.now());
  emotion=newEmotion(performance.now(),Math.random,currentCharacter);
  emotion.sleepAfter=prefs.sleep?prefs.sleep*60000:Infinity;
  stage.dataset.rest="";
  delete stage.dataset.bedtime;
}
function onActivity(event) {
  if (paused || !currentActor) return;
  if (dragging) return;
  // A menu selection can deliver its release after the command.
  if(["mouse-move","mouse-up","key-up"].includes(event.type)&&["hello","feed"].includes(behavior.clip?.name))return;
  waitingToEnter=false;
  if(event.type==="mouse-move")event={...event,nx:event.nx*prefs.sensitivity/100,ny:event.ny*prefs.sensitivity/100};
  const now=performance.now();
  const returning=now-emotion.last>=Math.max(180000,emotion.sleepAfter??600000);
  activityBehavior(behavior,event,now);
  express(emotion,event,now);
  if(returning&&event.type==="mouse-move")window.petApi.say?.("return");
  respond(event,prefs.keys&&prefs.keyNames);
}

stage.addEventListener("contextmenu",event=>{
  event.preventDefault();
  if(!dragging)window.petApi.openMenu();
});
stage.addEventListener("wheel",event=>{
  if(!event.ctrlKey||dragging||event.deltaY===0)return;
  event.preventDefault();
  prefs.size=clamp(prefs.size-2*Math.sign(event.deltaY),50,118);
  window.petApi.setScale(prefs.size/100);
},{passive:false});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") cancelPress();
});

let requestedCharacter;
window.petApi.onCharacter((id) => {
  requestedCharacter=id;
  if(!currentActor || !window.petApi.deferCharacter){
    if(!currentActor || id!==currentCharacter)chooseCharacter(id);
  }else if(id!==currentCharacter){
    poseSets[id].then(()=>{
      if(requestedCharacter===id && currentCharacter!==id)chooseCharacter(id);
    }).catch(console.error);
  }
});
window.petApi.onActivity(onActivity);
window.petApi.onReminder(()=>{
  if(paused||dragging||!prefs.expressions||stage.dataset.rest==="sleep")return;
  reaction(emotion,performance.now(),10,1350,1);
  schedule();
});
window.petApi.onDragStart(() => {
  waitingToEnter=false;
  wake();
  // Release input, retaining the last wrist positions for a continuous return.
  const {moves,shift,dip,dx,dy,last}=state;
  clearPose();
  Object.assign(state,{moves,shift,dip,dx,dy,last});
  press=null;
  dragging = true;
  carrying=true;
  pickUp(carry,emotion,performance.now());
  stage.classList.add("is-dragging");
  currentActor?.classList.add("dragging");
  setView("front");
});
window.petApi.onDragMove(speed=>{
  if(!dragging)return;
  carryInput(carry,speed,performance.now());
  schedule();
});
window.petApi.onDragEnd(() => {
  stage.classList.remove("is-dragging");
  if(dragging)putDown(carry,emotion,performance.now());
  dragging = false;
  currentActor?.classList.remove("dragging");
  setView("front");
  schedule();
});
window.petApi.onPaused((value) => {
  waitingToEnter=false;
  wake();

  clearPose();

  if (!dragging) setView("front");
  paused = value;
});
window.petApi.onPreferences(value=>{
  const old=prefs;
  prefs={...prefs,...value};
  if(!prefs.entrance&&behavior.clip?.name==="hello")leaveBehavior(behavior,performance.now(),150);
  if(!prefs.keyNames||!prefs.keys)for(const t of state.taps)t.project=false;
  actors.style.opacity=String(prefs.opacity/100);
  stage.dataset.theme=prefs.character;
  if(old.expressions!==prefs.expressions||old.sleep!==prefs.sleep||old.autonomy!==prefs.autonomy||old.touch!==prefs.touch||old.character!==prefs.character||old.night!==prefs.night)wake();
  emotion.sleepAfter=prefs.sleep?prefs.sleep*60000:Infinity;
  schedule();
});

if(!window.petApi.deferCharacter)currentActor = makeActor(currentCharacter);
