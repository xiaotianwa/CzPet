// The main process owns one deadline timer, even with the settings window closed.
// On wake, combine overdue reminders without replaying missed intervals.
const minute=60000;
const repeats=["water","stand"];
function createSchedule(prefs,{due,changed,now=Date.now,later=setTimeout,cancel=clearTimeout}){
  const next={};
  let timer;
  function snapshot(){
    return {next:{...next}};
  }
  function arm(){
    cancel(timer);
    const target=Math.min(...Object.values(next));
    if(Number.isFinite(target))timer=later(tick,Math.max(0,target-now()));
    changed(snapshot());
  }
  function tick(){
    const t=now(),events=[];
    for(const key of repeats){
      if(next[key]<=t){
        events.push(key);
        next[key]=t+prefs[key+"Minutes"]*minute;
      }
    }
    arm();
    if(events.length)due(events);
  }
  function configure(key){
    const all=key==="init"||key==="reset";
    if(!all&&!repeats.some(k=>key===k||key===k+"Minutes"))return;
    for(const k of repeats){
      if(!all&&key!==k&&key!==k+"Minutes")continue;
      if(prefs[k])next[k]=now()+prefs[k+"Minutes"]*minute;
      else delete next[k];
    }
    arm();
  }
  configure("init");
  return {snapshot,configure,refresh:tick,stop:()=>cancel(timer)};
}

// Anchor the speech tail near the head. Never resize or offset the pet.
function placeBubble(rect,area){
  const width=212,height=78;
  const at=rect.x+rect.width*.56;
  const x=Math.round(Math.max(area.x,Math.min(at-width/2,area.x+area.width-width)));
  const below=rect.y-area.y<height-6;
  const y=below?rect.y+rect.height-6:rect.y-height+6;
  return {bounds:{x,y:Math.max(area.y,Math.min(y,area.y+area.height-height)),width,height},
    below,tail:Math.round(Math.max(30,Math.min(width-30,at-x)))};
}
module.exports={createSchedule,placeBubble};
