const fs=require("node:fs");
const path=require("node:path");
const names={blond:"小泽",gold:"玉米肠泽泽"};
const defaults={
  character:"blond",size:66,opacity:100,top:true,remember:true,
  through:false,snap:false,fullscreen:false,quiet:false,
  expressions:true,autonomy:true,frequency:2,night:true,touch:true,amplitude:100,sensitivity:100,sleep:10,
  water:false,waterMinutes:60,stand:false,standMinutes:45,
  paused:false,keys:true,mouse:true,keyNames:false,highlight:true,
  entrance:true,dialogue:true,stroll:true,blondTalk:{},goldTalk:{}
};
const ranges={size:[50,118,2],opacity:[25,100,1],amplitude:[50,125,5],sensitivity:[50,150,5]};
function normalize(key,v){
  if(!Object.hasOwn(defaults,key))return;
  if(key==="blondTalk"||key==="goldTalk"){
    if(!v||typeof v!=="object"||Array.isArray(v))return;
    const out={};
    for(const k of ["nick","hello","pat","break","return","feed"]){
      if(typeof v[k]==="string")out[k]=Array.from(v[k].replace(/[\x00-\x1f]/g,"").trim()).slice(0,k==="nick"?6:14).join("");
    }
    for(const k of ["from","to"])if(typeof v[k]==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v[k]))out[k]=v[k];
    return out;
  }
  if(key==="character")return typeof v==="string"&&Object.hasOwn(names,v)?v:undefined;
  if(key==="frequency")return [1,2,3].includes(v)?v:undefined;
  if(key==="sleep")return [0,5,10,20,30].includes(v)?v:undefined;
  if(key==="waterMinutes"||key==="standMinutes")return [15,30,45,60,90,120].includes(v)?v:undefined;
  if(ranges[key]){
    if(!Number.isFinite(v))return;
    const [min,max,step]=ranges[key];
    return Math.min(max,Math.max(min,Math.round(v/step)*step));
  }
  if(typeof v==="boolean")return v;
}
function load(dir){
  const data={...defaults};
  try{
    const source=JSON.parse(fs.readFileSync(path.join(dir,"settings.json"),"utf8"));
    for(const k of Object.keys(defaults))data[k]=normalize(k,source[k])??defaults[k];
    if(data.remember&&Number.isSafeInteger(source.x)&&Number.isSafeInteger(source.y)){
      data.x=source.x;data.y=source.y;
    }
  }catch{
    try{
      data.character=normalize("character",fs.readFileSync(path.join(dir,"character.txt"),"utf8").trim())||"blond";
    }catch{}
  }
  return data;
}
function save(dir,state){
  const file=path.join(dir,"settings.json");
  const keys=Object.keys(defaults);
  if(state.remember)keys.push("x","y");
  fs.writeFileSync(file+".tmp",JSON.stringify(state,keys,2));
  fs.renameSync(file+".tmp",file);
}
function snapBounds(rect,area){
  const result={...rect};
  for(const [key,length] of [["x","width"],["y","height"]]){
    const far=area[key]+area[length]-rect[length];
    if(Math.abs(result[key]-area[key])<=16)result[key]=area[key];
    else if(Math.abs(result[key]-far)<=16)result[key]=far;
  }
  return result;
}
module.exports={names,defaults,normalize,load,save,snapBounds};
