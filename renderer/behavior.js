// One gesture at a time. Angles are radians, distances use the seated portrait's coordinates.
const durations={look:3230,wrist:2080,
  yawn:2380,doze:2940,pat:1650,poke:760,wake:720};
function gesture(name,start,sign=1){
  return {name,start,sign};
}
function sampleGesture(clip,now,gold){
  const {name,start,sign}=clip;
  const t=Math.max(0,now-start),end=durations[name];
  const ramp=(a,d)=>phase(t-a,d);
  const hold=(inTime,outTime,delay=0)=>ramp(delay,inTime)*(1-ramp(end-outTime,outTime));
  const z={name,dx:0,dy:0,roll:0,gaze:0,down:0,blink:0,twist:0,heart:0,mood:0};
  const k=gold?.74:1;
  switch(name){
    case "look":{
      if(gold){
        const drift=hold(1150,970);
        z.roll=sign*.036*drift;
        z.dy=8*drift;
        z.down=.58*drift;
        z.blink=ramp(1280,205)*(1-ramp(1540,310));
        break;
      }
      const a=hold(580,670,180),turn=1-1.68*ramp(1450,590);
      z.roll=sign*k*a*turn*.096;
      z.dx=sign*turn*a*7;
      z.dy=3*a;
      z.gaze=sign*hold(210,370)*(1-1.75*ramp(1370,270));
      break;
    }
    case "wrist":
      z.twist=.18*Math.sin(t*.0084)*hold(380,490);
      z.down=.8*hold(360,640);
      z.dy=6*hold(460,660);
      break;
    case "doze":
      if(gold){
        z.dy=13*hold(950,790);
        z.down=.75*hold(550,500)*(1-ramp(1350,470));
        z.roll=sign*.038*hold(900,760);
        z.blink=ramp(650,400)*(1-ramp(1280,495));
        break;
      }
      z.dy=30*(ramp(150,1190)-.83*ramp(1610,295)-.17*ramp(2140,590));
      z.roll=sign*.094*k*hold(1150,820);
      z.blink=hold(650,1140,280);
      z.down=.85*hold(750,1050);
      break;
    case "yawn":
      z.dy=7*hold(380,620)-7*hold(570,930,360);
      z.roll=.065*sign*k*hold(850,860);
      z.mood=hold(185,290)>.2?8:0;
      break;
    case "pat":{
      const w=hold(355,480);
      z.dx=sign*6*w*Math.sin(t*.006);
      z.dy=w*(7+4*Math.cos(t*.010));
      z.roll=sign*k*w*(.071+.038*Math.sin(t*.006));
      z.heart=ramp(75,235)*(1-ramp(end-540,470));
      z.mood=10;
      break;
    }
    case "poke":
      z.roll=sign*(gold?-.048:.092)*hold(135,560);
      z.dx=sign*(gold?-4:7)*hold(148,475);
      z.dy=3*hold(145,420);
      break;
    case "wake":
      z.dy=6*hold(90,290);
      z.roll=.048*sign*k*hold(172,390);
      z.mood=5;
      break;
  }
  return z;
}
function blendOut(next,previous,elapsed,span){
  for(const key of Object.keys(previous)){
    if(typeof previous[key]!=="number"||key==="mood")continue;
    const a=phase(elapsed,key==="twist"?Math.min(span,65):span);
    next[key]=mix(previous[key],next[key]||0,a);
  }
  return next;
}

// Only transient clocks and counters. Interrupt at the current pose so the
// first keystroke or mouse event never has to wait for an animation to finish.
function newBehavior(now,random=Math.random){
  return {random,clip:null,last:null,exit:null,sign:1,sleeping:false,
    next:now+8800,lastInput:-Infinity,work:0,keys:0,breakAt:0,nightAt:0};
}
function startBehavior(b,name,now,sign){
  b.clip=gesture(name,now,sign??(b.sign*=-1));
}
function leaveBehavior(b,now,span=270){
  if(b.last&&b.clip)b.exit={from:b.last,start:now,span};
  b.clip=null;
}
function activityBehavior(b,event,now){
  const type=event.type;
  const waking=b.sleeping;
  b.sleeping=false;
  if(!["wake","pat","poke"].includes(b.clip?.name)){
    leaveBehavior(b,now,waking?348:185);
    if(waking)startBehavior(b,"wake",now);
  }
  if(now-b.lastInput>10000){b.keys=0;b.work=now}
  if(type==="key-down")b.keys++;
  b.lastInput=now;
  b.next=now+8200;
}
function touchBehavior(b,type,now,dir){
  b.sleeping=false;
  leaveBehavior(b,now,150);
  startBehavior(b,type,now,dir);
  b.next=now+10900;
}
function behaviorAt(b,e,now,prefs,gold,holding,hour){
  const idle=holding?0:now-e.last;
  const auto=prefs.autonomy!==false&&prefs.expressions;
  const pace=[0,1.7,1,.58][prefs.frequency??2];
  if(b.clip&&now-b.clip.start>=durations[b.clip.name])b.clip=null;
  if(auto&&!holding){
    if(idle>=(e.sleepAfter??600000)){
      if(!b.sleeping)leaveBehavior(b,now);
      b.sleeping=true;
    }else if(!b.clip&&!b.exit&&idle>1800&&now>=e.until){
      let action;
      const clock=hour??new Date().getHours();
      const night=prefs.night&&(clock>=23||clock<6);
      const gap=now-b.lastInput;
      if(now>=b.breakAt&&gap<9500&&(b.keys>=65||b.lastInput-b.work>=48000)){
        action="wrist";
        b.keys=0;b.work=now;b.breakAt=now+50000*pace;
      }else if(idle>=180000&&(idle-180000)%45000<400){
        action="yawn";
      }else if(now>=b.next&&idle>=8000*pace){
        action="look";
        if(night&&now>=b.nightAt&&idle>26000){
          action="doze";b.nightAt=now+76000;
        }
      }
      if(action){
        startBehavior(b,action,now);
        b.next=now+durations[action]+(11500+12500*b.random())*pace;
      }
    }
  }
  let sample=b.clip?sampleGesture(b.clip,now,gold):null;
  if(b.exit){
    if(now-b.exit.start>=b.exit.span)b.exit=null;
    else{
      sample??=sampleGesture(gesture("look",now),now,gold);
      blendOut(sample,b.exit.from,now-b.exit.start,b.exit.span);
    }
  }
  b.last=sample;
  return sample;
}
