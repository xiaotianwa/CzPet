// Expression numbers match the approved contact sheets. Only event timings
// and short counters are retained here, never key sequences or typed text.
function newEmotion(now,random=Math.random,id="blond"){
  return {gold:id==="gold",last:now,frame:now,random,blinkAt:now+3000+4000*random(),
    previous:1,mood:1,changed:now-500,priority:0,until:0,
    typing:-Infinity,quick:-Infinity,busy:-Infinity,erase:-Infinity,touch:-Infinity,
    clicks:-Infinity,lookAt:-Infinity,tx:0,ty:0,x:0,y:0};
}
function reaction(e,now,mood,duration,priority){
  if(now<e.until&&e.priority>priority)return;
  e.priority=priority;e.until=now+duration;e.intent=mood;
}
function burst(e,field,now,gap){
  const key=field+"Count";
  e[key]=now-e[field]<gap?e[key]+1:1;
  e[field]=now;
  return e[key];
}
function express(e,event,now){
  if(now-e.last>=(e.sleepAfter??600000)||e.mood===9)reaction(e,now,5,850,3);
  e.last=now;
  if(event.type==="mouse-move"){
    e.tx=clamp(event.gazeX??event.nx??0,-1,1);
    e.ty=clamp(event.gazeY??event.ny??0,-1,1);
    e.lookAt=now;
  }
  if(event.type==="key-down"){
    const code=keyboard.caps[event.slot]?.code;
    const ctrl=event.held?.some(i=>[29,3613].includes(keyboard.caps[i]?.code));
    const count=burst(e,"typing",now,385);
    if(code===14||code===3667||(ctrl&&code===44)){
      if(burst(e,"erase",now,550)>=3)reaction(e,now,6,1400,3);
    }else if(ctrl&&code===31)reaction(e,now,4,950,3);
    if(burst(e,"quick",now,165)>=7){
      e.busy=now;
      reaction(e,now,e.gold?1:7,670,2);
    }else if(count>=3)reaction(e,now,3,920,1);
  }
  if(event.type==="mouse-down"&&burst(e,"clicks",now,280)>=4)
    reaction(e,now,5,940,2);
  if(event.type==="pet-head"||event.type==="pet-cheek"){
    const count=burst(e,"touch",now,1120);
    const first=event.type==="pet-head"?10:5;
    const mood=e.gold?(count>=4?12:count>=2?6:first):(count>=5?12:count>=3?11:first);
    reaction(e,now,mood,e.gold?1650:1350,4);
  }
}
function sampleEmotion(e,now,holding=false,action=null){
  if(holding)e.last=now;
  const idle=now-e.last;
  const asleep=idle>=(e.sleepAfter??600000);
  const yawn=idle>=180000&&(idle-180000)%45000<2250;
  const proud=!e.gold&&now-e.busy<1750&&now-e.typing>=630;
  let mood=asleep?9:yawn?8:now<e.until?e.intent:proud?4:1;
  if(action?.mood)mood=action.mood;
  if(mood!==e.mood){
    e.previous=e.mood;e.mood=mood;e.changed=now;
  }
  const blinkTime=now-e.blinkAt;
  const slow=idle>60000?(e.gold?1.94:1.48):1;
  if(blinkTime>210*slow){
    const repeat=!e.repeat&&idle>2400&&idle<45000&&!action&&e.random()<(e.gold?.09:.16);
    e.repeat=repeat;
    e.blinkAt=now+(repeat?115+85*e.random():3000+4000*e.random());
  }
  let blink=[8,9,10].includes(mood)?0:
    phase(blinkTime,67*slow)*(1-phase(blinkTime-94*slow,112*slow));
  if(action)blink=Math.max(blink,action.blink);
  const follow=1-phase(now-e.lookAt-950,660);
  const dt=Math.min(100,Math.max(0,now-e.frame));
  const alpha=1-Math.exp(-dt/85);
  const glance=action?action.gaze:idle>15000&&!asleep?e.gold?.11*Math.sin(idle/4900):Math.sin((idle-15000)/2200)*.55:0;
  e.x=mix(e.x,e.tx*follow+glance,alpha);
  e.y=mix(e.y,e.ty*follow+(action?action.down:idle>60000?(e.gold?.5:.25):0),alpha);
  e.frame=now;
  const blend=phase(now-e.changed,asleep?360:175);
  const breath=.5-.5*Math.cos(now*2*Math.PI/(asleep?5600:e.gold?4910:4270)+.22*Math.sin(now/3050));
  const nod=asleep?blend*6:e.previous===9?(1-blend)*6:0;
  return {mood,previous:e.previous,blend,blink,x:e.x,y:e.y,
    lift:nod-breath*(asleep?2:2.8),rest:asleep?"sleep":idle>30000?"quiet":"",
    fast:!!action||blend<1||blink>0||e.blinkAt-now<120||now-e.lookAt<1850};
}
