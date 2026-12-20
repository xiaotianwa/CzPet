// Distances in pet-window widths. The same clock drives the host and settings.
function strollRange(gold){return gold?.62:1.06}
function sampleStroll(t,gold,dir,distance){
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const returning=t>=4000;
  const local=returning?t-4300:t-1000;
  const u=clamp(local/2700),r=.10;
  const progress=(u<r?u*u/(2*r):u>1-r?1-r-(1-u)**2/(2*r):u-r/2)/(1-r);
  const travel=returning?1-progress:progress;
  const edge=Math.min(t,8000-t),up=ease((edge-450)/490);
  const turn=dir*(returning?-1:1);
  if(edge<450)return {travel,up,pose:{arrival:1500+(450-edge)*2.1}};
  if(local>=-70&&local<=2770){
    const steps=Math.max(3,Math.round(7*distance/strollRange(gold)));
    const step=progress*steps;
    return {travel,up,pose:{profile:true,turn,walk:step*Math.PI,step,
      steps,pace:distance/steps,stride:ease(Math.min(step,steps-step)*2),
      pivot:ease(Math.min(local+70,2770-local)/105)}};
  }
  const sit=1-up,look=dir*(1-2*ease((t-3770)/460))*up;
  return {travel,up,pose:{walk:0,stride:0,sit,angle:.026*look,
    offset:0,top:.138+sit*(gold?.018:.034),
    height:.836,turn:look,yaw:look*ease((edge-745)/185)}};
}

// Each stance has a fixed world contact. Only the swinging foot advances.
// Half-length first and last steps bring both feet together at the turn.
function strollFoot(p,leg){
  const k=Math.min(p.steps-1,Math.floor(p.step)),f=p.step-k;
  const moving=k%2===leg;
  const start=Math.max(0,k-1),end=Math.min(p.steps,k+1);
  // The supporting foot is a half-step ahead at contact.
  const target=n=>n===0?0:n>=p.steps-1?p.steps:n+.5;
  const x=moving?target(start)+(target(end)-target(start))*f*f*(3-2*f):target(k);
  return {x:(x-p.step)*p.pace,lift:moving?Math.sin(Math.PI*f)**2:0};
}

function applyStroll(sample,walk,now,gold){
  if(walk?.arrival!==undefined){
    sample.gesture={...sampleGesture(gesture("hello",now-walk.arrival),now,gold),shine:0};
    sample.face.blink=sample.gesture.blink;
    sample.strollSeat=(gold?.17:.27)*phase(2320-walk.arrival,820);
  }else if(walk){
    sample.standing=walk;
    sample.face.x=walk.turn*.55;
  }
}
