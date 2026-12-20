const api=window.center;
const $=s=>document.querySelector(s);
const paths={
 bell:"M5 10a7 7 0 1 1 14 0v4l2 3H3l2-3ZM10 20q2 3 4 0M12 2v1",
 chat:"M21 12a9 8 0 0 1-9 8q-2 0-4-1l-5 2 1-5a9 8 0 1 1 17-4M8 12h.3m3.5 0h.3m3.5 0h.3",
 minus:"M5 12h14",close:"M6 6l12 12M6 18L18 6",check:"M4 12l5 5L20 6",
 face:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 10v1m6-1v1M9 15q3 3 6 0",
 desktop:"M4 4h16q2 0 2 2v10H2V6q0-2 2-2M12 16v4m-5 0h10",
 spark:"M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9M18 2v6m-3-3h6m-2 11v5m-2.5-2.5h5",
 shield:"M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6",
 tune:"M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z",
 size:"M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
 drop:"M12 2Q5 11 5 14a7 7 0 1 0 14 0Q19 11 12 2M9 14q0 3 3 4",
 pin:"M9 3h10l-1 2-2 1v6l3 3H5l3-3V6L6 5V3h3M12 15v7",
 location:"M19 10q0 5-7 12-7-7-7-12a7 7 0 1 1 14 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
 mouse:"M12 2q7 0 7 8v4q0 8-7 8t-7-8v-4q0-8 7-8M12 6v4",
 keyboard:"M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M7 15h10",
 sleep:"M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11M16 3v6m-3-3h6",
 start:"M12 2v9M6 5a9 9 0 1 0 12 0",
 undo:"M4 5v6h6M4 11a8 8 0 1 1 1 6",
 note:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.3",
 heart:"M12 21 4 13C-2 6 7 1 12 7c5-6 14-1 8 6z",
 eye:"M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0"
};
function icon(id){
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[id]+'"/></svg>';
}
const sections=[
 ["形象与外观","face","按住 Ctrl，在桌宠上滚动鼠标滚轮也能调整大小。",[
  ["size","size","桌宠大小","调整人物和桌面道具的整体尺寸",[50,118,2]],
  ["opacity","drop","不透明度","调低后，桌宠会变得半透明",[25,100,1]],
  ["top","pin","始终置顶","让桌宠显示在其他窗口上方"],
  ["remember","location","记住位置","下次启动时回到上次停留的地方"]
 ]],
 ["桌面互动","desktop","右击桌宠可打开设置或切换大小。开启穿透后，可从托盘图标进入设置。",[
  ["through","mouse","鼠标穿透","点击可穿过桌宠。单击托盘图标即可恢复"],
  ["snap","location","贴靠屏幕边缘","在距离工作区边缘 16 像素以内松手时贴边"],
  ["fullscreen","desktop","全屏时隐藏","Windows 报告全屏、忙碌或演示状态时暂时隐藏"],
  ["quiet","sleep","忙碌时淡化","连续打字时降低不透明度，停下后恢复"],
  ["home","undo","找回桌宠","移动到当前屏幕的右下角","立即归位"]
 ]],
 ["动作与表情","spark","点头顶会开心，戳脸会惊讶。按住头顶片刻，看看它的反应。",[
  ["expressions","face","动态表情","眨眼、视线跟随和情绪变化"],
  ["autonomy","spark","自主行为","小泽会好奇地张望，玉米肠泽泽会安静放空"],
  ["frequency","tune","待机动作频率","控制两次自主动作之间的等待时间",{1:"舒缓",2:"标准",3:"活泼"}],
  ["night","sleep","深夜打盹","23 点至次日 6 点打盹，小泽每晚会提醒一次"],
  ["touch","heart","摸头与戳脸","开启点击和长按时的表情反馈"],
  ["amplitude","spark","拖拽摆幅","调整提起时身体和四肢的摆动幅度",[50,125,5]],
  ["sensitivity","mouse","鼠标灵敏度","调整跟随鼠标时的手部移动范围",[50,150,5]],
  ["sleep","sleep","闲置入睡","没有键鼠操作多久后进入睡眠",{5:"5 分钟",10:"10 分钟",20:"20 分钟",30:"30 分钟",0:"从不"}]
 ]],
 ["输入与隐私","shield","即使隐藏键名，手指位置也可能透露按键。输入密码或共享屏幕时请暂停联动。",[
  ["paused","shield","暂停键鼠联动","立即停止输入动画并清除当前按键状态"],
  ["keys","keyboard","键盘动作","根据实际按键控制手指敲击"],
  ["mouse","mouse","鼠标动作","跟随鼠标移动、点击和滚轮"],
  ["keyNames","eye","显示按键名称","触键时，在对应键位上方浮起粉光键帽"],
  ["highlight","spark","键帽高亮","突出显示按下的键位"]
 ]],
 ["日常提醒","bell","关闭设置窗口后，桌宠仍会提醒你。两项同时到点时，只弹出一个气泡。",[
  ["water",null,"喝水提醒","定时提醒你喝口水"],
  ["stand",null,"久坐提醒","定时提醒你起来走走"]
 ]],
 ["通用设置","tune","偏好保存在当前用户的本机目录，不保存输入内容。",[
  ["startup","start","开机自启动","登录 Windows 后自动启动桌宠"],
  ["reset","undo","恢复默认设置","重置外观、位置、交互及隐私选项","恢复默认"],
  ["quit","close","退出桌宠","关闭桌宠和托盘图标","退出"]
 ]]
];


if(window.showAbout){
  sections[2][3].splice(1,0,
    ["entrance","spark","进场动画","角色先走到桌前，坐好后再摆上键盘和鼠标"],
    ["dialogue","chat","情景对话","见面、摸头和休息时偶尔说句话，不影响日常提醒"],
    ["personal","heart","专属称呼与台词","为当前角色设置昵称、五种回应和安静时段","编辑台词"],
    ["stroll","location","桌边散步","空闲 90 秒后沿工作区底边走一圈，操作键鼠时回座"],
    ["preview-walk","desktop","散步预览","在设置中查看起身、散步和回座的完整动作","预览散步"]);
  sections.push(["关于","note","",[]]);
}
let state;
function notice(text,error=false){
  $("#status").classList.toggle("error",error);
  $("#status").innerHTML=icon(error?"note":"check");
  $("#status").append(text);
}
function sync(next){
  state=next;
  document.body.dataset.theme=state.character;
  const img=$(".buddy img"),src="../assets/characters/"+state.character+"-front.png";
  if(img.getAttribute("src")!==src)img.src=src;
  $(".bubble").textContent=state.character==="gold"?"今天也要元气满满！":"今天也一起加油！";
  for(const button of document.querySelectorAll(".card")){
    const selected=button.dataset.id===state.character;
    button.setAttribute("aria-pressed",String(selected));
    button.querySelector(".badge").innerHTML=selected?icon("check")+"使用中":"切换";
  }
  for(const input of document.querySelectorAll("[data-field]")){
    const key=input.dataset.field,value=state[key];
    if(input.type==="checkbox")input.checked=value;
    else input.value=value;
    if(input.type==="range"){
      input.style.setProperty("--pct",(value-input.min)/(input.max-input.min)*100+"%");
      input.nextElementSibling.textContent=value+"%";
    }
    input.disabled=(["keys","mouse"].includes(key)&&state.paused)||
      (["highlight","keyNames"].includes(key)&&(state.paused||!state.keys))||
      (["entrance","autonomy","touch","sleep"].includes(key)&&!state.expressions)||
      (["frequency","night"].includes(key)&&(!state.expressions||!state.autonomy));
  }
  syncLife();
  notice(state.error||"已保存到本机",!!state.error);
}
function change(key,value){
  notice("正在保存");
  api.update(key,value);
}
function select(index){
  const [label,,tip,rows]=sections[index];
  $("h1").textContent=label;
  $("main").scrollTop=0;
  $("#options").classList.toggle("behavior",index===2);
  $(".cards").hidden=index!==0;
  $("#options").classList.toggle("daily",index===4);
  [...$("nav").children].forEach((b,i)=>b.setAttribute("aria-current",String(index===i)));
  $("footer").innerHTML=icon("note")+tip;
  $("#options").replaceChildren();
  const about=label==="关于";
  $("#options").classList.toggle("about",about);
  $("footer").hidden=about;
  if(about)window.showAbout($("#options"));
  for(const [key,symbol,title,description,kind] of rows){
    const row=document.createElement("div");
    row.className="row";
    row.innerHTML=(symbol?'<span class="symbol">'+icon(symbol)+'</span>':'')+'<label class="copy" for="f-'+key+'"><strong>'+title+'</strong><small>'+description+'</small></label>';
    let control;
    if(typeof kind==="string"){
      control=document.createElement("button");
      control.className="action";control.textContent=kind;
      control.onclick=()=>key==="reset"?$("dialog").showModal():key==="personal"?personalize():key==="preview-walk"?previewWalk():api.action(key);
    }else{
      if(Array.isArray(kind)){
        control=document.createElement("input");
        control.type="range";
        [control.min,control.max,control.step]=kind;
      }else if(kind){
        control=document.createElement("select");
        for(const [value,text] of Object.entries(kind))control.add(new Option(text,value));
      }else{
        control=document.createElement("input");control.type="checkbox";
      }
      control.dataset.field=key;
      control.oninput=()=>{
        const v=control.type==="checkbox"?control.checked:Number(control.value);
        sync({...state,[key]:v});
        change(key,v);
      };
    }
    control.id="f-"+key;
    if(key==="water"||key==="stand"){
      row.className="reminder-card "+key;
      const art=document.createElement("div");
      art.className="illustration";
      art.innerHTML='<i class="star"></i><img alt="" src="'+key+'.svg"><i class="star"></i>';
      row.prepend(art);
      const period=document.createElement("select");
      period.id="f-"+key+"Minutes";
      period.dataset.field=key+"Minutes";
      period.setAttribute("aria-label",title+"间隔");
      for(const n of [15,30,45,60,90,120])period.add(new Option("每 "+n+" 分钟",n));
      period.oninput=()=>change(period.dataset.field,Number(period.value));
      const interval=document.createElement("label");
      interval.append("提醒间隔",period);
      const preview=document.createElement("button");
      preview.id="preview-"+key;
      preview.className="action";
      preview.setAttribute("aria-label","预览"+title+"气泡");
      preview.innerHTML=icon("chat")+"预览气泡";
      preview.onclick=()=>api.action(preview.id);
      row.append(control,interval,preview);
    }else row.append(control);
    if(control.type==="range")row.append(document.createElement("output"));
    $("#options").append(row);
  }
  if(state)sync(state);
}
sections.forEach(([label,symbol],i)=>{
  const button=document.createElement("button");
  button.innerHTML=icon(symbol)+label;
  button.onclick=()=>select(i);
  $("nav").append(button);
});
for(const button of document.querySelectorAll(".card"))button.onclick=()=>change("character",button.dataset.id);
$("#min").innerHTML=icon("minus");
$("#min").onclick=()=>api.action("min");
$("#close").innerHTML=icon("close");
$("#close").onclick=()=>api.action("close");
$("dialog form").onsubmit=event=>{
  event.preventDefault();
  $("dialog").close();
  if(event.submitter?.value==="reset")api.action("reset");
};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("dialog[open]"))api.action("close")});
select(0);
api.onState(sync);
api.read().then(sync);


function syncLife(){
  const next=state.timing?.next||{};
  for(const key of ["water","stand"]){
    const desc=$('label[for="f-'+key+'"] small');
    if(desc)desc.textContent=state[key]&&next[key]?"下次提醒 "+new Date(next[key]).toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit",hour12:false}):key==="water"?"定时提醒你喝口水":"定时提醒你起来走走";
  }
}

function personalize(){
  const key=state.character+"Talk",profile=state[key]||{},gold=state.character==="gold";
  const d=document.createElement("dialog");
  d.className="personal";
  d.innerHTML='<h2>'+(gold?'玉米肠泽泽':'小泽')+' · 专属台词</h2><p>称呼会加在问候和归来的开头，台词留空时用原句。</p><form><div class="times"><b>安静时段</b><input type="time" aria-label="开始" name="from"> 至 <input type="time" aria-label="结束" name="to"></div><small>仅暂停情景对话。可跨午夜，时间留空则全天可说话。</small><div class="buttons"><button type="button">取消</button><button>保存</button></div></form>';
  const form=d.querySelector("form");
  for(const [name,title,placeholder] of [
    ["nick","怎么称呼你","例如，小新"],["hello","见面",gold?"玉米肠泽泽，报到。":"嗨，给我挪个小角落？"],
    ["pat","摸头",gold?"发型……算了，随你。":"再摸一下，就一下！"],["break","休息",gold?"刚才那段，敲得挺快。":"手指也该下课啦。"],
    ["return","归来",gold?"你回来啦，我没睡。":"回来啦，刚好想你了。"],["feed","投喂",gold?"这颗玉米，够甜。":"奶茶要加双份珍珠！"]
  ]){
    const label=document.createElement("label"),input=document.createElement("input");
    input.name=name;input.maxLength=name==="nick"?6:14;input.placeholder=placeholder;
    label.append(title,input);form.insertBefore(label,form.querySelector(".times"));
  }
  for(const input of form.querySelectorAll("input"))input.value=profile[input.name]||"";
  form.querySelector("button").onclick=()=>d.close();
  form.onsubmit=e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(form));
    if((!data.from)!==(!data.to)||data.from&&data.from===data.to){
      form.querySelector('small').textContent='请选择不同的开始和结束时间，或同时清空。';return;
    }
    change(key,data);d.close();
  };
  d.onclose=()=>d.remove();
  document.body.append(d);d.showModal();
}

function previewWalk(){
  const dialog=document.createElement("dialog");
  dialog.className="walk-preview";
  dialog.setAttribute("aria-label","桌边散步预览");
  dialog.innerHTML='<div><strong>桌边散步</strong><button aria-label="关闭">'+icon("close")+'</button></div>'+
    '<iframe title="散步动画" tabindex="-1"></iframe><div><span></span><button>'+icon("undo")+'重新播放</button></div>';
  const frame=dialog.querySelector("iframe");
  frame.src="walk.html?character="+state.character;
  dialog.querySelector("span").textContent=state.character==="gold"?"玉米肠泽泽":"小泽";
  dialog.querySelector("button").onclick=()=>dialog.close();
  dialog.querySelector("div:last-child button").onclick=()=>frame.contentWindow.replay?.();
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
